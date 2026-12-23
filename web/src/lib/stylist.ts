import {
  COLOR_NAMES,
  OCCASION_MAP,
  STYLES,
  STYLE_MAP,
  categoryLabel,
  seasonForDate,
  type OccasionId,
  type StyleId,
} from "./catalog";
import { getAiStatus, requestStylistAi } from "./ai";
import { buildInsights } from "./insights";
import { addStylistMessage, getLearnedPreferences, getProfile, listItems, recentOutfitKeys } from "./repo";
import { getWeather } from "./weather";
import {
  StylingError,
  buildCandidate,
  buildStylingContext,
  evaluateOutfit,
  generateOutfits,
  weatherInputFromInfo,
  type OutfitCandidate,
  type StylingContext,
} from "./styling/engine";
import { cleanupStaleOutfits, persistCandidates } from "./styling/service";
import type { ClothingItem, Outfit, Profile, WeatherInfo } from "./types";

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, few: 3, several: 4, couple: 2,
};

const STYLE_PATTERNS: [RegExp, StyleId][] = [
  [/street\s?wear|urban|hip[- ]?hop|\bstreet\b/, "streetwear"],
  [/smart[- ]casual/, "smart-casual"],
  [/business[- ]casual/, "business-casual"],
  [/\bformal\b|black[- ]tie|tuxedo/, "formal"],
  [/old[- ]money|quiet luxury|elegant|classy|polished|refined|sophisticated/, "old-money"],
  [/minimal(ist)?|clean|simple|understated|monochrome/, "minimalist"],
  [/sporty|athletic|sport/, "sporty"],
  [/vintage|retro|throwback|90s|old school/, "vintage"],
  [/modern|contemporary|trendy|fashionable/, "modern"],
  [/\bcasual\b|relaxed|laid[- ]back/, "casual"],
];

const OCCASION_PATTERNS: [RegExp, OccasionId][] = [
  [/interview|job interview/, "interview"],
  [/wedding/, "wedding"],
  [/formal (event|dinner|night)|gala|awards?|red carpet|ceremony/, "formal-event"],
  [/business (meeting|dinner)|meeting|client|presentation|conference|board/, "business"],
  [/\boffice\b|work(day)?|professional|workplace/, "office"],
  [/date( night)?|romantic|dinner (date|with)/, "date"],
  [/party|night out|club|celebration|birthday|festival/, "party"],
  [/travel|airport|flight|trip|commut/, "travel"],
  [/vacation|holiday|beach|resort/, "vacation"],
  [/\bgym\b|workout|run(ning)?|sport|training|football|basketball|athlet/, "sport"],
  [/everyday|daily|errand|weekend|hang(ing)? out|chill/, "everyday"],
];

const CATEGORY_KEYWORDS: [RegExp, string[], string][] = [
  [/t[- ]?shirts?|\btees?\b/, ["tshirt"], "T-shirt"],
  [/\bshirts?\b/, ["shirt"], "shirt"],
  [/hoodies?|hoody|sweatshirt/, ["hoodie"], "hoodie"],
  [/sweaters?|jumpers?|pullover|knitwear/, ["sweater"], "sweater"],
  [/jackets?|bomber|overshirt|blazer/, ["jacket"], "jacket"],
  [/coats?|trench|parka|overcoat/, ["coat"], "coat"],
  [/\bpants?\b|trousers?|chinos?/, ["pants"], "pants"],
  [/jeans?|denim/, ["jeans", "pants"], "jeans"],
  [/shorts?/, ["shorts"], "shorts"],
  [/sneakers?|trainers?|kicks/, ["sneakers"], "sneakers"],
  [/boots?/, ["boots"], "boots"],
  [/loafers?|oxfords?|dress shoes?|heels?|footwear/, ["shoes", "boots"], "smart shoes"],
  [/\bshoes?\b/, ["shoes", "sneakers", "boots"], "shoes"],
  [/accessor(y|ies)|bag|watch|cap|hat|belt|scarf|sunglasses|jewel/, ["accessory"], "accessory"],
];

const WEATHER_WORDS = /today|tonight|now|weather|outside|rain|cold|hot|warm|chilly|freezing/;
const DIFFERENT_WORDS = /different|something new|usual style|surprise|switch it up|change (my|it up)|new direction|outside my comfort/;

export type ParsedIntent = {
  count: number;
  style?: StyleId;
  occasion?: OccasionId;
  season?: string;
  anchorItemId?: string;
  anchorItem?: ClothingItem;
  anchorMissing?: string;
  requestedColors: string[];
  different: boolean;
  mentionsToday: boolean;
  anchorAttempt: boolean;
};

function parseCount(message: string): number {
  const digit = /\b(\d{1,2})\b/.exec(message);
  if (digit) {
    const n = Number(digit[1]);
    if (n >= 1 && n <= 10) return n;
  }
  const word = /\b(one|two|three|four|five|six|seven|eight|nine|ten|few|several|couple)\b/i.exec(message);
  if (word) return NUMBER_WORDS[word[1].toLowerCase()] ?? 3;
  return 3;
}

function findAnchor(message: string, items: ClothingItem[]): { item?: ClothingItem; missing?: string; attempted: boolean } {
  const lower = message.toLowerCase();
  const colorsFound = COLOR_NAMES.slice().sort((a, b) => b.length - a.length).filter((c) => new RegExp(`\\b${c.replace(/ /g, "\\s+")}\\b`).test(lower));
  const categoriesFound = CATEGORY_KEYWORDS.filter(([re]) => re.test(lower));
  const anchorAttempt = /\b(using|with|match(es)?|pair(s|ed)? with|go(es)? with|based on|around|this|these|that|my)\b/.test(lower) && (colorsFound.length > 0 || categoriesFound.length > 0);
  if (!anchorAttempt) return { attempted: false };

  const tokens = new Set(lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2));
  let best: { item: ClothingItem; score: number } | null = null;
  for (const item of items) {
    // When the user names a category or colour, only real matches qualify. Never swap in a
    // different colour/category just because it is close (e.g. "black jacket" != brown jacket).
    if (categoriesFound.length > 0 && !categoriesFound.some(([, cats]) => cats.includes(item.category))) continue;
    const colorMatches = colorsFound.includes(item.color_name) || item.secondary_colors.some((c) => colorsFound.includes(c));
    if (colorsFound.length > 0 && !colorMatches) continue;
    let score = 0;
    if (colorsFound.includes(item.color_name)) score += 3;
    else if (colorMatches) score += 1;
    for (const [, cats] of categoriesFound) {
      if (cats.includes(item.category)) {
        score += cats.length === 1 ? 3 : 2;
        break;
      }
    }
    const nameTokens = item.name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2);
    for (const t of nameTokens) if (tokens.has(t)) score += 0.75;
    if (score > 0 && (!best || score > best.score)) best = { item, score };
  }
  if (best && best.score >= 2) return { item: best.item, attempted: true };
  const label = [colorsFound[0], categoriesFound[0]?.[2]].filter(Boolean).join(" ");
  return { attempted: true, missing: label || "that piece" };
}

export function parseIntent(message: string, items: ClothingItem[]): ParsedIntent {
  const lower = message.toLowerCase();
  let style: StyleId | undefined;
  for (const [re, id] of STYLE_PATTERNS) {
    if (re.test(lower)) {
      // "formal event" is an occasion, not necessarily a formal style request.
      if (id === "formal" && /formal (event|dinner|night)/.test(lower) && !/formal (outfit|look|style)/.test(lower)) continue;
      style = id;
      break;
    }
  }
  let occasion: OccasionId | undefined;
  for (const [re, id] of OCCASION_PATTERNS) {
    if (re.test(lower)) {
      occasion = id;
      break;
    }
  }
  let season: string | undefined;
  if (/winter|freezing|snow/.test(lower)) season = "winter";
  else if (/summer|beach heat/.test(lower)) season = "summer";
  else if (/autumn|fall\b/.test(lower)) season = "autumn";
  else if (/spring/.test(lower)) season = "spring";

  const requestedColors = COLOR_NAMES.filter((c) => new RegExp(`\\b${c.replace(/ /g, "\\s+")}\\b`).test(lower));
  const different = DIFFERENT_WORDS.test(lower);
  const anchor = findAnchor(message, items);
  return {
    count: parseCount(message),
    style,
    occasion,
    season,
    anchorItemId: anchor.item?.id,
    anchorItem: anchor.item,
    anchorMissing: anchor.missing,
    requestedColors,
    different,
    mentionsToday: WEATHER_WORDS.test(lower),
    anchorAttempt: anchor.attempted,
  };
}

function pickAlternativeStyle(profile: Profile, items: ClothingItem[]): StyleId {
  const wanted: StyleId[] = ["vintage", "modern", "streetwear", "old-money", "minimalist", "smart-casual", "sporty", "casual"];
  for (const s of wanted) {
    if (!profile.preferred_styles.includes(s) && items.some((i) => i.styles.includes(s))) return s;
  }
  for (const s of wanted) if (!profile.preferred_styles.includes(s)) return s;
  return "modern";
}

function scoreToLabel(score: number): string {
  if (score >= 85) return "excellent match";
  if (score >= 75) return "strong match";
  if (score >= 60) return "solid match";
  return "workable match";
}

function buildRuleReply(args: {
  intent: ParsedIntent;
  candidates: OutfitCandidate[];
  weather: WeatherInfo | null;
  profile: Profile;
  items: ClothingItem[];
  style?: string;
  occasion?: string;
  season: string;
}): string {
  const { intent, candidates, weather, profile, items, style, occasion, season } = args;
  const lines: string[] = [];
  const best = candidates[0];
  const styleLabel = style ? STYLE_MAP[style] ?? style : null;
  const occasionLabel = occasion && OCCASION_MAP[occasion] ? OCCASION_MAP[occasion].label : null;

  if (intent.anchorMissing) {
    lines.push(`I could not find “${intent.anchorMissing}” in your wardrobe, so I will not pretend you own it. Here are real combinations from the pieces you do have.`);
  } else if (intent.anchorItem) {
    lines.push(`Building around your ${intent.anchorItem.name} (${categoryLabel(intent.anchorItem.category).toLowerCase()}).`);
  } else if (intent.different) {
    lines.push(`Trying something different from your usual ${profile.preferred_styles.length ? profile.preferred_styles.map((s) => STYLE_MAP[s] ?? s).join(" / ") : "look"}${styleLabel ? ` — leaning into ${styleLabel.toLowerCase()}` : ""}.`);
  } else if (intent.mentionsToday) {
    lines.push("Here is what I would wear today from your wardrobe.");
  } else if (styleLabel || occasionLabel) {
    const lead = [styleLabel, occasionLabel ? (styleLabel ? `for ${occasionLabel.toLowerCase()}` : occasionLabel) : null].filter(Boolean).join(" ");
    lines.push(`${lead} — built only from clothes you own.`);
  } else {
    lines.push(`Here ${candidates.length === 1 ? "is an outfit" : `are ${candidates.length} outfits`} from your wardrobe.`);
  }

  if (weather) {
    lines.push(`Weather in ${weather.location}: ${Math.round(weather.temperature)}°C, ${weather.condition.toLowerCase()}${weather.isRain ? " (rain)" : ""}.`);
  } else if (intent.mentionsToday || season === "winter" || season === "summer") {
    lines.push(`I used a ${season} temperature estimate because no city is saved. Set your city in Settings for live weather.`);
  }

  if (best) {
    lines.push(`Top pick: ${best.name} — ${best.score}/100 (${scoreToLabel(best.score)}). ${best.breakdown.parts[0]?.explanation ?? ""}`.trim());
    if (candidates.length < intent.count) {
      lines.push(`I could only build ${candidates.length} distinct look${candidates.length === 1 ? "" : "s"} for this brief from the pieces you own. Add more tops, bottoms or shoes to unlock more variety.`);
    }
    const weak = [...best.breakdown.parts].sort((a, b) => a.score - b.score)[0];
    if (weak && weak.score < 0.55) lines.push(`Watch out: ${weak.explanation}`);
  }

  const formalTarget = occasion && OCCASION_MAP[occasion] ? OCCASION_MAP[occasion].formality : 0;
  if (formalTarget >= 3.8) {
    const formalEnough = items.filter((i) => i.formality >= 3.6).length;
    if (formalEnough === 0) {
      lines.push("Your wardrobe has no piece tagged formal enough for that occasion yet. Adding a crisp collared shirt and smart trousers or shoes would unlock it.");
    }
  }
  if (candidates.length > 0 && !intent.anchorItem && !items.some((i) => i.category === "accessory")) {
    lines.push("Tip: add a watch, bag or cap to your wardrobe and FiTLY can finish looks with an accessory.");
  }
  if (best && best.score < 55) {
    const insights = buildInsights(items);
    const tip = insights.suggestions[0];
    const essential = insights.missingEssentials[0];
    if (tip) lines.push(`To raise the score: ${tip.reason}`);
    else if (essential) lines.push(`To raise the score: ${essential.hint} (${essential.label})`);
  }
  return lines.join("\n\n");
}

export type StylistReply = {
  userMessage: { id: string; content: string; created_at: string };
  message: { id: string; role: "assistant"; content: string; created_at: string };
  outfits: Outfit[];
  engine: "gemini" | "rules";
  notice?: string;
  intent: { style?: string; occasion?: string; season?: string; count: number; anchorItemId?: string };
};

export async function runStylist(userId: string, rawMessage: string): Promise<StylistReply> {
  const message = rawMessage.trim().slice(0, 1000);
  const userMsg = addStylistMessage(userId, "user", message);
  const items = listItems(userId);
  const profile = getProfile(userId);
  const learned = getLearnedPreferences(userId);
  const intent = parseIntent(message, items);

  let weather: WeatherInfo | null = null;
  if (profile.city) {
    try {
      weather = await getWeather({ city: profile.city });
    } catch {
      weather = null;
    }
  }

  if (items.length === 0) {
    const reply = "Your wardrobe is empty right now, so I cannot build a real outfit yet. Upload a few pieces — a top, bottoms and shoes is enough to start — and ask me again.";
    const saved = addStylistMessage(userId, "assistant", reply, [], { engine: "rules", notice: "No wardrobe items yet." });
    return {
      userMessage: userMsg,
      message: { id: saved.id, role: "assistant", content: reply, created_at: saved.created_at },
      outfits: [],
      engine: "rules",
      notice: "Add clothes to your wardrobe first.",
      intent: { count: 0 },
    };
  }

  const season = intent.season || weather?.season || seasonForDate();
  let style: string | undefined = intent.style;
  if (intent.different && !style) style = pickAlternativeStyle(profile, items);
  const occasion = intent.occasion ?? (intent.mentionsToday ? "everyday" : profile.preferred_occasions[0] ?? "everyday");
  const ctx: StylingContext = buildStylingContext({
    style,
    occasion,
    season,
    weather: weatherInputFromInfo(weather),
    profile,
    learned,
  });
  // Colours named in the message are a request only when they are not just naming the anchor piece.
  const anchorColors = intent.anchorItem ? [intent.anchorItem.color_name, ...intent.anchorItem.secondary_colors] : [];
  if (intent.requestedColors.length && !(anchorColors.length > 0 && intent.requestedColors.every((c) => anchorColors.includes(c)))) {
    ctx.preferredColors = intent.requestedColors;
  }

  // 1) Rule-based engine always runs first: it is the guardrail and the transparent fallback.
  let ruleCandidates: OutfitCandidate[] = [];
  let ruleError: string | null = null;
  const recentKeys = recentOutfitKeys(userId, intent.different ? 14 : 7);
  try {
    cleanupStaleOutfits(userId);
    ruleCandidates = generateOutfits(items, ctx, {
      anchorItemId: intent.anchorItemId,
      count: Math.min(5, intent.count),
      recentKeys,
    });
  } catch (e) {
    if (e instanceof StylingError) ruleError = e.message;
    else throw e;
  }

  if (ruleError) {
    const reply = `${ruleError} Once those pieces are uploaded, ask me again and I will build outfits from them.`;
    const saved = addStylistMessage(userId, "assistant", reply, [], { engine: "rules" });
    return {
      userMessage: userMsg,
      message: { id: saved.id, role: "assistant", content: reply, created_at: saved.created_at },
      outfits: [],
      engine: "rules",
      notice: ruleError,
      intent: { style, occasion, season, count: intent.count },
    };
  }

  // 2) Optional Gemini stylist: it must select only real wardrobe IDs. Anything else is rejected.
  let notice: string | undefined;
  let engine: "gemini" | "rules" = "rules";
  let aiOutfits: OutfitCandidate[] = [];
  let aiReply = "";
  const status = await getAiStatus();
  const anchorMissing = !!intent.anchorMissing;

  if (status.configured && !anchorMissing) {
    const recent = recentKeys.slice(0, 5).map((k) => ({ name: "Recent look", item_names: k.split("|").map((id) => items.find((i) => i.id === id)?.name ?? "item") }));
    const ai = await requestStylistAi({
      userId,
      message,
      wardrobe: items,
      profile,
      weather,
      recent,
      count: Math.min(8, intent.count),
      ruleBasedDraft: ruleCandidates.slice(0, 3).map((c) => ({ name: c.name, item_ids: c.itemIds })),
    });
    if (ai && ai.reply) {
      const byId = new Map(items.map((i) => [i.id, i]));
      let rejected = 0;
      for (const draft of ai.outfits ?? []) {
        const ids = [...new Set(draft.item_ids ?? [])];
        const valid = ids.every((id) => byId.has(id));
        if (!ids.length || !valid) {
          rejected += 1;
          continue;
        }
        const chosen = ids.map((id) => byId.get(id)!);
        const evaluated = evaluateOutfit(chosen, ctx);
        const key = ids.slice().sort().join("|");
        const base = buildCandidate(chosen, key, evaluated, ctx);
        aiOutfits.push({ ...base, name: draft.name?.trim() || base.name, description: draft.reason?.trim() || base.description });
      }
      if (rejected > 0) {
        notice = "Gemini suggested some items that are not in your wardrobe. Those were rejected; outfits use only clothing you own.";
      }
      aiReply = ai.reply;
      engine = "gemini";
    } else if (ai === null) {
      notice = status.serviceReachable
        ? "Gemini was not available (quota or request limit), so this answer uses FiTLY's rule-based stylist."
        : "The AI service is not reachable, so this answer uses FiTLY's rule-based stylist.";
    }
  } else if (!status.configured) {
    notice = "Gemini is not configured, so this answer uses FiTLY's rule-based outfit engine on your real wardrobe.";
  } else if (anchorMissing) {
    notice = "I answered from your real wardrobe. Set the item you mentioned to get anchor-based styling.";
  }

  if (engine === "gemini") {
    if (aiOutfits.length === 0) {
      // Advice-only answer or invalid outfits: fall back to rule-built looks if none came back.
      if (ruleCandidates.length > 0 && /outfit|wear|look|suggest|give me/i.test(message)) {
        aiOutfits = ruleCandidates.slice(0, Math.min(5, intent.count));
        notice = [notice, "Gemini returned no usable outfit picks, so FiTLY added looks from its rule engine."].filter(Boolean).join(" ");
      }
    }
    const outfits = aiOutfits.length ? persistCandidates(userId, aiOutfits, "stylist") : [];
    const content = aiReply.trim();
    const saved = addStylistMessage(
      userId,
      "assistant",
      content,
      outfits.map((o) => ({ id: o.id, name: o.name, item_ids: o.item_ids, score: o.score })),
      { engine, notice, style, occasion, season, model: status.chatModel },
    );
    return {
      userMessage: userMsg,
      message: { id: saved.id, role: "assistant", content, created_at: saved.created_at },
      outfits,
      engine,
      notice,
      intent: { style, occasion, season, count: intent.count, anchorItemId: intent.anchorItemId },
    };
  }

  const reply = buildRuleReply({ intent, candidates: ruleCandidates, weather, profile, items, style, occasion, season });
  const outfits = persistCandidates(userId, ruleCandidates, "stylist");
  const saved = addStylistMessage(
    userId,
    "assistant",
    reply,
    outfits.map((o) => ({ id: o.id, name: o.name, item_ids: o.item_ids, score: o.score })),
    { engine, notice, style, occasion, season },
  );
  return {
    userMessage: userMsg,
    message: { id: saved.id, role: "assistant", content: reply, created_at: saved.created_at },
    outfits,
    engine,
    notice,
    intent: { style, occasion, season, count: intent.count, anchorItemId: intent.anchorItemId },
  };
}

export { STYLES };
