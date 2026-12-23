import {
  CATEGORY_MAP,
  CATEGORY_PRIORS,
  OCCASION_MAP,
  STYLE_MAP,
  categoryLabel,
  categoryRole,
  type ItemRole,
} from "../catalog";
import { colorHarmony, isNeutralColor } from "../color";
import type { ClothingItem, ScoreBreakdown, ScorePart, WeatherInfo } from "../types";

export class StylingError extends Error {}

export type WeatherInput = { temperature: number; precipitation?: number; condition?: string };

export type StylingContext = {
  style?: string;
  occasion?: string;
  season: string;
  weather?: WeatherInput | null;
  preferredColors: string[];
  avoidedColors: string[];
  preferredStyles: string[];
  preferredFits: string[];
  learnedStyles: Record<string, number>;
  learnedColors: Record<string, number>;
};

export type Evaluated = {
  score: number;
  breakdown: ScoreBreakdown;
  explanation: string;
};

export type OutfitCandidate = {
  key: string;
  name: string;
  description: string;
  itemIds: string[];
  items: ClothingItem[];
  score: number;
  breakdown: ScoreBreakdown;
  explanation: string;
  style: string;
  occasion: string;
  season: string;
  weather: string;
};

const WEIGHTS: Record<string, { label: string; weight: number }> = {
  color: { label: "Colour coordination", weight: 0.3 },
  style: { label: "Style consistency", weight: 0.2 },
  occasion: { label: "Occasion fit", weight: 0.2 },
  weather: { label: "Weather & season", weight: 0.15 },
  proportion: { label: "Proportions", weight: 0.1 },
  preference: { label: "Personal preference", weight: 0.05 },
};

const SEASON_TEMP: Record<string, number> = { spring: 16, summer: 28, autumn: 14, winter: 5 };

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function roleOf(item: ClothingItem): ItemRole {
  return categoryRole(item.category);
}

function groupRoles(items: ClothingItem[]): Partial<Record<ItemRole, ClothingItem>> & { accessories?: ClothingItem[] } {
  const out: Partial<Record<ItemRole, ClothingItem>> & { accessories?: ClothingItem[] } = {};
  for (const item of items) {
    const role = roleOf(item);
    if (role === "accessory") {
      out.accessories = [...(out.accessories ?? []), item];
    } else if (!out[role]) {
      (out as Record<string, unknown>)[role] = item;
    }
  }
  return out;
}

export function targetWarmth(temperature: number): number {
  if (temperature >= 27) return 1;
  if (temperature >= 22) return 2;
  if (temperature >= 16) return 3;
  if (temperature >= 9) return 4;
  return 5;
}

export function describeTemperature(temperature: number): string {
  if (temperature >= 28) return "hot";
  if (temperature >= 22) return "warm";
  if (temperature >= 16) return "mild";
  if (temperature >= 9) return "cool";
  return "cold";
}

function resolveTemperature(ctx: StylingContext): { temp: number; source: "weather" | "season" } {
  if (ctx.weather && Number.isFinite(ctx.weather.temperature)) return { temp: ctx.weather.temperature, source: "weather" };
  return { temp: SEASON_TEMP[ctx.season] ?? 18, source: "season" };
}

function isRainy(ctx: StylingContext): boolean {
  if (!ctx.weather) return false;
  const condition = (ctx.weather.condition ?? "").toLowerCase();
  return (ctx.weather.precipitation ?? 0) >= 0.2 || /rain|drizzle|shower|thunder|storm/.test(condition);
}

// ---------- part scorers ----------

function scoreColor(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const roles = groupRoles(items);
  const top = roles.top, bottom = roles.bottom, shoes = roles.shoes, outer = roles.outer;
  const accessories = roles.accessories ?? [];
  const pairs: { a: ClothingItem; b: ClothingItem; w: number }[] = [];
  if (top && bottom) pairs.push({ a: top, b: bottom, w: 0.34 });
  if (bottom && shoes) pairs.push({ a: bottom, b: shoes, w: 0.2 });
  if (top && shoes) pairs.push({ a: top, b: shoes, w: 0.14 });
  if (outer && top) pairs.push({ a: outer, b: top, w: 0.11 });
  if (outer && bottom) pairs.push({ a: outer, b: bottom, w: 0.12 });
  for (const acc of accessories.slice(0, 2)) {
    if (top) pairs.push({ a: acc, b: top, w: 0.04 });
    if (bottom) pairs.push({ a: acc, b: bottom, w: 0.03 });
  }
  if (pairs.length === 0) {
    return { score: 0.7, note: "Colour: not enough colour pairs to judge yet." };
  }

  const results = pairs.map((p) => {
    const h = colorHarmony(
      { name: p.a.color_name, hex: p.a.color_hex },
      { name: p.b.color_name, hex: p.b.color_hex },
    );
    return { ...p, ...h };
  });
  const totalW = results.reduce((s, r) => s + r.w, 0);
  let score = results.reduce((s, r) => s + r.score * r.w, 0) / totalW;

  // Pattern balance: several loud patterns compete; one patterned piece is easy to style.
  const loudPatterns = new Set(["striped", "plaid", "check", "graphic", "floral", "polka dot", "camo", "tie-dye", "animal print", "colour block"]);
  const patterned = items.filter((i) => loudPatterns.has(i.pattern));
  let patternNote = "";
  if (patterned.length >= 2) {
    score -= 0.12;
    patternNote = ` Two patterned pieces (${patterned.map((i) => i.name).join(" and ")}) compete for attention, so keep them apart for a cleaner look.`;
  } else if (patterned.length === 1) {
    score += 0.02;
    patternNote = ` The ${patterned[0].pattern} pattern on the ${patterned[0].name} is balanced by solid colours.`;
  }

  const names = items.map((i) => i.color_name.toLowerCase());
  const fav = items.filter((i) => ctx.preferredColors.includes(i.color_name));
  const avoided = items.filter((i) => ctx.avoidedColors.includes(i.color_name));
  if (fav.length) score += Math.min(0.1, 0.05 * fav.length);
  if (avoided.length) score -= 0.2 * avoided.length;

  const sortedByScore = [...results].sort((a, b) => a.score - b.score);
  const weakest = sortedByScore[0];
  const strongest = sortedByScore[sortedByScore.length - 1];
  score = clamp(score);

  let note = "";
  if (strongest.score >= 0.85) {
    note += `The ${strongest.a.name} (${strongest.a.color_name}) and ${strongest.b.name} (${strongest.b.color_name}) make a ${strongest.label}.`;
  } else {
    note += `${titleCase(strongest.a.color_name)} with ${strongest.b.color_name} reads as a ${strongest.label}.`;
  }
  if (weakest.score < 0.6) {
    note += ` Watch the ${weakest.a.color_name} ${categoryLabel(weakest.a.category).toLowerCase()} next to the ${weakest.b.color_name} ${categoryLabel(weakest.b.category).toLowerCase()} — ${weakest.label}.`;
  }
  if (new Set(names.filter((n) => isNeutralColor(n))).size >= 2) {
    note += " The neutral base keeps the whole combination calm.";
  }
  note += patternNote;
  if (avoided.length) note += ` Includes ${avoided.map((i) => i.color_name).join(", ")}, a colour you prefer to avoid.`;
  else if (fav.length) note += ` Uses your favourite colour${fav.length > 1 ? "s" : ""}: ${[...new Set(fav.map((i) => i.color_name))].join(", ")}.`;
  return { score, note };
}

function scoreStyle(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const main = items.filter((i) => roleOf(i) !== "accessory");
  const requested = ctx.style;
  if (requested && requested !== "custom") {
    const label = STYLE_MAP[requested] ?? requested;
    const known = main.filter((i) => i.styles.length > 0);
    if (known.length === 0) {
      return { score: 0.5, note: `None of these pieces have style tags yet. Edit them in My Wardrobe to judge ${label} consistency.` };
    }
    const matched = known.filter((i) => i.styles.includes(requested));
    const score = clamp(0.15 + 0.85 * (matched.length / Math.max(known.length, main.length)));
    let note = `${matched.length} of ${main.length} pieces are tagged ${label}.`;
    if (matched.length === 0) note += ` This reads as a different style — useful for trying something new, less so for a strict ${label} brief.`;
    else if (matched.length === main.length) note += ` The style is consistent from top to shoes.`;
    const prefBonus = ctx.preferredStyles.includes(requested) ? 1 : 0;
    return { score: clamp(score + prefBonus * 0.04 + (ctx.learnedStyles[requested] ?? 0) * 0.05), note };
  }

  if (requested === "custom" || !requested) {
    const prefs = ctx.preferredStyles;
    if (prefs.length) {
      const mainWithStyle = main.filter((i) => i.styles.length > 0);
      const matched = mainWithStyle.filter((i) => i.styles.some((s) => prefs.includes(s)));
      const score = clamp(0.35 + 0.65 * (matched.length / Math.max(main.length, 1)));
      return { score, note: `Matches your saved style preferences (${prefs.map((p) => STYLE_MAP[p] ?? p).join(", ")}) on ${matched.length} of ${main.length} pieces.` };
    }
    const tagged = main.filter((i) => i.styles.length > 0);
    const unique = new Set(tagged.flatMap((i) => i.styles));
    const score = tagged.length === 0 ? 0.6 : clamp(0.55 + 0.1 * Math.min(unique.size, 3));
    return { score, note: tagged.length === 0 ? "No style tags yet; the look is judged on colour and weather only." : `The pieces share a ${[...unique].slice(0, 3).map((s) => STYLE_MAP[s] ?? s).join(" / ")} mood.` };
  }
  return { score: 0.6, note: "" };
}

function scoreOccasion(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const occasion = ctx.occasion && OCCASION_MAP[ctx.occasion] ? OCCASION_MAP[ctx.occasion] : null;
  const target = occasion?.formality ?? 2.5;
  const label = occasion?.label ?? "everyday wear";
  const main = items.filter((i) => roleOf(i) !== "accessory");
  const mean = main.reduce((s, i) => s + i.formality, 0) / Math.max(main.length, 1);
  let score = 1 - Math.min(1, Math.abs(mean - target) / 2.5);
  let note = "";
  if (target >= 4 && Math.max(...main.map((i) => i.formality)) < 3.6) {
    score -= 0.25;
    note += `Nothing here is formal enough for ${label.toLowerCase()} — add a collared shirt, tailored trousers or proper shoes. `;
  }
  if (mean < target - 0.9) note += `The formality level sits at ${mean.toFixed(1)}/5 against ${target.toFixed(1)}/5 for ${label.toLowerCase()}, so this reads too casual.`;
  else if (mean > target + 0.9) note += `The formality level (${mean.toFixed(1)}/5) is above what ${label.toLowerCase()} needs (${target.toFixed(1)}/5) — fine if you want to dress it up.`;
  else note += `The formality level (${mean.toFixed(1)}/5) lines up with ${label.toLowerCase()} (${target.toFixed(1)}/5).`;
  return { score: clamp(score), note };
}

function scoreWeather(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const { temp, source } = resolveTemperature(ctx);
  const rainy = isRainy(ctx);
  const target = targetWarmth(temp);
  const roles = groupRoles(items);
  const outer = roles.outer;
  const hasOuter = !!outer;
  const innerTarget = hasOuter ? Math.max(1, target - 1) : target;

  const warmthScore = (item: ClothingItem, ideal: number) => 1 - Math.min(1, Math.abs(item.warmth - ideal) / 3);
  let sum = 0, weight = 0;
  for (const item of items) {
    const role = roleOf(item);
    if (role === "outer") continue;
    if (role === "accessory") continue;
    const ideal = role === "shoes" ? Math.min(innerTarget, 3) : innerTarget;
    const w = role === "shoes" ? 0.7 : 1;
    sum += warmthScore(item, ideal) * w;
    weight += w;
  }
  if (hasOuter) {
    sum += warmthScore(outer, target) * 1;
    weight += 1;
  }
  let warmthFit = weight > 0 ? sum / weight : 0.5;
  const notes: string[] = [];

  if (hasOuter && temp >= 26) {
    warmthFit *= 0.55;
    notes.push("At this temperature an outer layer will feel too warm.");
  }
  if (!hasOuter && temp <= 10) {
    warmthFit *= 0.65;
    notes.push("It is cold and this look has no jacket or coat — add a warm layer.");
  }
  if (rainy && !hasOuter) {
    warmthFit *= 0.72;
    notes.push("Rain is expected and there is no outer layer for it.");
  }
  if (rainy && hasOuter) {
    const m = outer.material.toLowerCase();
    if (["leather", "nylon", "polyester", "canvas"].includes(m)) {
      warmthFit = clamp(warmthFit + 0.05);
      notes.push(`The ${outer.material} ${outer.name} handles wet weather well.`);
    } else {
      notes.push("Rain is expected; check that your outer layer can handle it and pair it with sturdy footwear.");
    }
  }
  if (roles.bottom?.category === "shorts" && temp < 15) {
    warmthFit *= 0.6;
    notes.push("Shorts are too light for this temperature.");
  }
  if (temp <= 8 && roles.shoes && ["sneakers", "shoes"].includes(roles.shoes.category) && roles.shoes.material !== "leather" && roles.shoes.material !== "unknown") {
    warmthFit *= 0.9;
    notes.push("Open or light footwear will feel cold; boots would be warmer.");
  }

  const core = items.filter((i) => roleOf(i) !== "accessory");
  const seasonFit = core.length
    ? core.reduce((s, i) => s + (i.seasons.length === 0 ? 0.6 : i.seasons.includes(ctx.season) ? 1 : 0.25), 0) / core.length
    : 0.6;
  const score = clamp(0.65 * warmthFit + 0.35 * seasonFit);

  const tempSrc = source === "weather" ? "" : " (season estimate — set your city for live weather)";
  let note = `${describeTemperature(temp)} conditions around ${Math.round(temp)}°C${tempSrc}.`;
  if (ctx.weather?.condition) note += ` Current sky: ${ctx.weather.condition.toLowerCase()}.`;
  if (roles.top && roles.bottom) {
    note += ` The warmth of the ${roles.top.name} and ${roles.bottom.name} suits a ${describeTemperature(temp)} day${hasOuter ? ` with the ${outer!.name} as your layer` : ""}.`;
  }
  if (seasonFit < 0.55) note += ` Some pieces are out of their usual ${ctx.season} season.`;
  if (notes.length) note += " " + notes.join(" ");
  return { score, note };
}

function pairProportion(top: ClothingItem | undefined, bottom: ClothingItem | undefined, style: string | undefined): number {
  if (!top || !bottom) return 0.85;
  const a = top.fit, b = bottom.fit;
  const key = `${a}|${b}`;
  const table: Record<string, number> = {
    "oversized|oversized": style === "streetwear" || style === "vintage" ? 0.82 : 0.45,
    "oversized|slim": 0.92,
    "oversized|regular": 0.85,
    "oversized|relaxed": 0.55,
    "relaxed|slim": 0.95,
    "relaxed|regular": 0.88,
    "relaxed|relaxed": 0.75,
    "relaxed|oversized": 0.5,
    "regular|slim": 0.9,
    "regular|regular": 0.9,
    "regular|relaxed": 0.88,
    "regular|oversized": 0.85,
    "slim|slim": 0.85,
    "slim|regular": 0.9,
    "slim|relaxed": 0.88,
    "slim|oversized": 0.65,
  };
  return table[key] ?? 0.85;
}

function scoreProportion(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const roles = groupRoles(items);
  const main = pairProportion(roles.top, roles.bottom, ctx.style);
  let score = main;
  const bits: string[] = [];
  if (roles.top && roles.bottom) {
    bits.push(`${roles.top.fit} ${categoryLabel(roles.top.category).toLowerCase()} with ${roles.bottom.fit} ${categoryLabel(roles.bottom.category).toLowerCase()}`);
  }
  if (roles.outer && roles.top) {
    let outerScore = 0.9;
    if (roles.outer.fit === "oversized" && ["oversized", "relaxed"].includes(roles.top.fit)) outerScore = 0.62;
    else if (roles.outer.fit === "slim" && roles.top.fit === "oversized") outerScore = 0.68;
    else if (roles.outer.fit === "slim" && roles.top.fit === "relaxed") outerScore = 0.8;
    score = 0.65 * main + 0.35 * outerScore;
    bits.push(`the ${roles.outer.fit} ${categoryLabel(roles.outer.category).toLowerCase()} layered over it`);
  }
  const prefMatches = items.filter((i) => ctx.preferredFits.includes(i.fit)).length;
  if (prefMatches) score = clamp(score + 0.03 * prefMatches);
  score = clamp(score);
  let note = bits.length ? `Silhouette: ${bits.join(", ")}.` : "Silhouette: fit balance is neutral.";
  if (score < 60 / 100 && score < 0.6) note += " The volumes fight each other — swap to a slimmer or more regular piece on one half.";
  else if (score >= 0.87) note += " The volumes balance well.";
  return { score, note };
}

function scorePreference(items: ClothingItem[], ctx: StylingContext): { score: number; note: string } {
  const hasProfile = ctx.preferredStyles.length + ctx.preferredColors.length + ctx.avoidedColors.length + ctx.preferredFits.length > 0;
  const hasLearned = Object.keys(ctx.learnedStyles).length + Object.keys(ctx.learnedColors).length > 0;
  if (!hasProfile && !hasLearned) {
    return { score: 0.65, note: "No fashion profile saved yet, so personal fit is scored neutrally. Complete your fashion profile to sharpen this." };
  }
  const main = items.filter((i) => roleOf(i) !== "accessory");
  const tagged = main.filter((i) => i.styles.length > 0);
  const stylePref = ctx.preferredStyles.length && tagged.length
    ? tagged.filter((i) => i.styles.some((s) => ctx.preferredStyles.includes(s))).length / main.length
    : 0.55;

  let colorPref = 0.65;
  const avoided = items.filter((i) => ctx.avoidedColors.includes(i.color_name));
  const favored = items.filter((i) => ctx.preferredColors.includes(i.color_name));
  if (favored.length) colorPref += Math.min(0.35, 0.15 * favored.length);
  if (avoided.length) colorPref -= 0.4 * avoided.length;
  colorPref = clamp(colorPref);

  const styleSignals = main.flatMap((i) => i.styles.map((s) => ctx.learnedStyles[s] ?? 0));
  const colorSignals = items.map((i) => ctx.learnedColors[i.color_name] ?? 0);
  const learnedAvg = [...styleSignals, ...colorSignals];
  const learnedScore = learnedAvg.length ? clamp(0.5 + 0.5 * (learnedAvg.reduce((a, b) => a + b, 0) / learnedAvg.length)) : 0.5;

  const fitPref = ctx.preferredFits.length ? items.filter((i) => ctx.preferredFits.includes(i.fit)).length / items.length : 0.6;
  const favShare = items.filter((i) => i.favorite).length / items.length;
  const score = clamp(0.35 * stylePref + 0.25 * colorPref + 0.2 * learnedScore + 0.1 * fitPref + 0.1 * favShare);

  const notes: string[] = [];
  if (avoided.length) notes.push(`includes ${[...new Set(avoided.map((i) => i.color_name))].join(", ")}, which you avoid`);
  else if (favored.length) notes.push(`uses your favourite ${[...new Set(favored.map((i) => i.color_name))].join(", ")}`);
  if (ctx.preferredStyles.length && tagged.some((i) => i.styles.some((s) => ctx.preferredStyles.includes(s)))) {
    notes.push(`fits your taste for ${ctx.preferredStyles.map((s) => STYLE_MAP[s] ?? s).join(" and ")}`);
  }
  const positiveLearned = Object.entries(ctx.learnedStyles).filter(([, v]) => v > 0.2).map(([k]) => STYLE_MAP[k] ?? k);
  if (positiveLearned.length) notes.push(`learned from your feedback: you rate ${positiveLearned.slice(0, 2).join(" and ")} highly`);
  const negativeLearned = Object.entries(ctx.learnedStyles).filter(([, v]) => v < -0.2).map(([k]) => STYLE_MAP[k] ?? k);
  if (negativeLearned.length) notes.push(`your feedback leaned away from ${negativeLearned.slice(0, 2).join(" and ")}`);
  const note = notes.length ? `Personal fit: ${notes.join("; ")}.` : "Personal fit: scored against your saved profile.";
  return { score, note };
}

// ---------- public API ----------

export function evaluateOutfit(items: ClothingItem[], ctx: StylingContext): Evaluated {
  const scorers: Record<string, (i: ClothingItem[], c: StylingContext) => { score: number; note: string }> = {
    color: scoreColor,
    style: scoreStyle,
    occasion: scoreOccasion,
    weather: scoreWeather,
    proportion: scoreProportion,
    preference: scorePreference,
  };
  const parts: ScorePart[] = [];
  let total = 0;
  for (const [key, meta] of Object.entries(WEIGHTS)) {
    const { score, note } = scorers[key](items, ctx);
    const s = clamp(score);
    parts.push({ key, label: meta.label, score: Math.round(s * 100) / 100, weight: meta.weight, explanation: note });
    total += s * meta.weight;
  }
  const rounded = Math.round(clamp(total) * 100);
  const explanation = parts.map((p) => `${p.label} (${Math.round(p.score * 100)}/100): ${p.explanation}`).join(" ");
  return { score: rounded, breakdown: { total: rounded, parts }, explanation };
}

function unaryScore(item: ClothingItem, ctx: StylingContext): number {
  const role = roleOf(item);
  let style = 0.55;
  if (ctx.style && ctx.style !== "custom") style = item.styles.includes(ctx.style) ? 1 : item.styles.length ? 0.15 : 0.5;
  else if (ctx.preferredStyles.length) style = item.styles.some((s) => ctx.preferredStyles.includes(s)) ? 0.9 : 0.4;

  const { temp } = resolveTemperature(ctx);
  const target = targetWarmth(temp);
  const ideal = role === "outer" ? target : role === "shoes" ? Math.min(target, 3) : target;
  const weather = 1 - Math.min(1, Math.abs(item.warmth - ideal) / 3);
  const season = item.seasons.length === 0 ? 0.6 : item.seasons.includes(ctx.season) ? 1 : 0.25;

  let color = 0.6;
  if (ctx.preferredColors.includes(item.color_name)) color = 1;
  if (ctx.avoidedColors.includes(item.color_name)) color = 0.05;

  const variety = 0.5 + 0.5 / (1 + item.wear_count) + (item.favorite ? 0.15 : 0);
  return 0.4 * style + 0.24 * (0.65 * weather + 0.35 * season) + 0.16 * color + 0.2 * Math.min(1, variety);
}

function pickForRole(items: ClothingItem[], role: ItemRole, ctx: StylingContext, limit: number): ClothingItem[] {
  return items
    .filter((i) => roleOf(i) === role)
    .map((item) => ({ item, u: unaryScore(item, ctx) }))
    .sort((a, b) => b.u - a.u)
    .slice(0, limit)
    .map((x) => x.item);
}

function outfitKey(items: ClothingItem[]): string {
  return items.map((i) => i.id).sort().join("|");
}

function outfitName(items: ClothingItem[]): string {
  const roles = groupRoles(items);
  const bits: string[] = [];
  if (roles.top) bits.push(`${titleCase(roles.top.color_name)} ${categoryLabel(roles.top.category).toLowerCase()}`);
  if (roles.bottom) bits.push(`${roles.bottom.color_name} ${categoryLabel(roles.bottom.category).toLowerCase()}`);
  if (roles.outer) bits.push(`${roles.outer.color_name} ${categoryLabel(roles.outer.category).toLowerCase()}`);
  if (!roles.top && !roles.bottom && items[0]) return items[0].name;
  return bits.join(" · ");
}

export type GenerateOptions = {
  anchorItemId?: string;
  count?: number;
  recentKeys?: string[];
  count_limit?: number;
};

export function generateOutfits(items: ClothingItem[], ctx: StylingContext, opts: GenerateOptions = {}): OutfitCandidate[] {
  const count = Math.max(1, Math.min(10, opts.count ?? 4));
  const topItems = pickForRole(items, "top", ctx, 10);
  const bottomItems = pickForRole(items, "bottom", ctx, 10);
  const shoeItems = pickForRole(items, "shoes", ctx, 10);
  const outerItems = pickForRole(items, "outer", ctx, 4);
  const accessoryItems = pickForRole(items, "accessory", ctx, 2);

  let anchorRole: ItemRole | null = null;
  let anchor: ClothingItem | null = null;
  if (opts.anchorItemId) {
    anchor = items.find((i) => i.id === opts.anchorItemId) ?? null;
    if (!anchor) throw new StylingError("The item you picked is not in your wardrobe anymore.");
    anchorRole = roleOf(anchor);
    if (anchorRole === "other") {
      throw new StylingError("This item is filed under “Other clothing”, so FiTLY cannot place it in an outfit yet. Open it and pick a real category first.");
    }
  }

  const lists: Record<"top" | "bottom" | "shoes", ClothingItem[]> = {
    top: anchorRole === "top" ? [anchor!] : topItems,
    bottom: anchorRole === "bottom" ? [anchor!] : bottomItems,
    shoes: anchorRole === "shoes" ? [anchor!] : shoeItems,
  };
  const missing: string[] = [];
  if (!lists.top.length) missing.push("a top (T-shirt, shirt, hoodie or sweater)");
  if (!lists.bottom.length) missing.push("a bottom (pants, jeans or shorts)");
  if (!lists.shoes.length) missing.push("shoes (shoes, sneakers or boots)");
  if (missing.length) {
    throw new StylingError(`FiTLY needs more pieces before it can build an outfit. Add ${missing.join(", ")} in My Wardrobe.`);
  }

  const { temp } = resolveTemperature(ctx);
  let outerList: (ClothingItem | null)[];
  if (anchorRole === "outer") outerList = [anchor];
  else if (temp >= 27) outerList = [null];
  else outerList = [null, ...outerItems];

  let accessoryList: (ClothingItem | null)[];
  if (anchorRole === "accessory") accessoryList = [anchor];
  else accessoryList = [null, ...accessoryItems];

  const recent = new Set(opts.recentKeys ?? []);
  const candidates: { items: ClothingItem[]; key: string; evaluated: Evaluated }[] = [];

  for (const top of lists.top) {
    for (const bottom of lists.bottom) {
      for (const shoes of lists.shoes) {
        for (const outer of outerList) {
          for (const accessory of accessoryList) {
            const combo = [top, bottom, shoes];
            if (outer) combo.push(outer);
            if (accessory) combo.push(accessory);
            const key = outfitKey(combo);
            if (recent.has(key)) continue;
            const evaluated = evaluateOutfit(combo, ctx);
            candidates.push({ items: combo, key, evaluated });
          }
        }
      }
    }
  }

  candidates.sort((a, b) => b.evaluated.score - a.evaluated.score);
  const top = candidates.slice(0, 200);

  const similarity = (a: string, b: string): number => {
    const sa = new Set(a.split("|"));
    const sb = new Set(b.split("|"));
    let shared = 0;
    for (const x of sa) if (sb.has(x)) shared += 1;
    return shared / (sa.size + sb.size - shared);
  };

  const picked: typeof top = [];
  for (const c of top) {
    if (picked.length >= count) break;
    if (picked.every((p) => similarity(p.key, c.key) < 0.5)) picked.push(c);
  }
  if (picked.length < count) {
    for (const c of top) {
      if (picked.length >= count) break;
      if (!picked.includes(c) && picked.every((p) => similarity(p.key, c.key) < 0.67)) picked.push(c);
    }
  }
  for (const c of top) {
    if (picked.length >= count) break;
    if (!picked.includes(c)) picked.push(c);
  }

  return picked.map((c) => buildCandidate(c.items, c.key, c.evaluated, ctx));
}

export function buildCandidate(items: ClothingItem[], key: string, evaluated: Evaluated, ctx: StylingContext): OutfitCandidate {
  const weatherLabel = ctx.weather
    ? `${Math.round(ctx.weather.temperature)}°C${isRainy(ctx) ? " · rain" : ""}`
    : `season: ${ctx.season}`;
  const styleLabel = ctx.style && ctx.style !== "custom" ? STYLE_MAP[ctx.style] ?? ctx.style : "Personal";
  const occasionLabel = ctx.occasion && OCCASION_MAP[ctx.occasion] ? OCCASION_MAP[ctx.occasion].label : "Everyday";
  const description = `${styleLabel} look for ${occasionLabel.toLowerCase()}, built for ${weatherLabel}.`;
  return {
    key,
    name: outfitName(items),
    description,
    itemIds: items.map((i) => i.id),
    items,
    score: evaluated.score,
    breakdown: evaluated.breakdown,
    explanation: evaluated.explanation,
    style: ctx.style ?? "",
    occasion: ctx.occasion ?? "",
    season: ctx.season,
    weather: weatherLabel,
  };
}

/** Finds the real wardrobe items that pair best with one item. */
export function findMatches(target: ClothingItem, wardrobe: ClothingItem[], limit = 4): { item: ClothingItem; score: number; reason: string }[] {
  const targetRole = roleOf(target);
  if (targetRole === "other") return [];
  const results: { item: ClothingItem; score: number; reason: string }[] = [];
  for (const other of wardrobe) {
    if (other.id === target.id) continue;
    const role = roleOf(other);
    if (role === "other" || role === targetRole) continue;
    // Outerwear pairs with everything but outerwear; shoes pair with clothes; accessories pair with clothes.
    const harmony = colorHarmony({ name: target.color_name, hex: target.color_hex }, { name: other.color_name, hex: other.color_hex });
    const styleOverlap = target.styles.length && other.styles.length
      ? target.styles.filter((s) => other.styles.includes(s)).length / Math.max(1, new Set([...target.styles, ...other.styles]).size)
      : 0.5;
    const formalityCloseness = 1 - Math.min(1, Math.abs(target.formality - other.formality) / 4);
    const score = Math.round((0.55 * harmony.score + 0.25 * styleOverlap + 0.2 * formalityCloseness) * 100);
    let reason = `${titleCase(target.color_name)} and ${other.color_name} make a ${harmony.label}.`;
    if (styleOverlap > 0.3) {
      const shared = target.styles.filter((s) => other.styles.includes(s)).map((s) => STYLE_MAP[s] ?? s);
      if (shared.length) reason += ` Both lean ${shared.slice(0, 2).join(" / ")}.`;
    }
    results.push({ item: other, score, reason });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function buildStylingContext(input: {
  style?: string;
  occasion?: string;
  season?: string;
  weather?: WeatherInput | null;
  profile: { preferred_styles: string[]; favorite_colors: string[]; avoided_colors: string[]; preferred_fits: string[] };
  learned?: { styles: Record<string, number>; colors: Record<string, number> };
}): StylingContext {
  return {
    style: input.style,
    occasion: input.occasion,
    season: input.season ?? "spring",
    weather: input.weather ?? null,
    preferredColors: input.profile.favorite_colors,
    avoidedColors: input.profile.avoided_colors,
    preferredStyles: input.profile.preferred_styles,
    preferredFits: input.profile.preferred_fits,
    learnedStyles: input.learned?.styles ?? {},
    learnedColors: input.learned?.colors ?? {},
  };
}

export function weatherInputFromInfo(weather: WeatherInfo | null | undefined): WeatherInput | null {
  if (!weather) return null;
  return { temperature: weather.temperature, precipitation: weather.precipitation, condition: weather.condition };
}

export function itemPrior(category: string) {
  return CATEGORY_PRIORS[category] ?? CATEGORY_PRIORS.other;
}

export { CATEGORY_MAP };
