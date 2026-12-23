import { COLOR_VOCAB, ESSENTIALS, NEUTRAL_COLORS, STYLES, categoryLabel } from "./catalog";
import type { ClothingItem } from "./types";

export type WardrobeSuggestion = {
  title: string;
  reason: string;
  category: string;
  kind: "gap" | "variety" | "upgrade";
};

export type WardrobeInsights = {
  total: number;
  favorites: number;
  totalWears: number;
  neverWorn: number;
  wearCoverage: number;
  byCategory: { category: string; label: string; count: number }[];
  mostWorn: { item: ClothingItem; wears: number }[];
  leastUsed: { item: ClothingItem; wears: number }[];
  missingEssentials: { id: string; label: string; hint: string }[];
  suggestions: WardrobeSuggestion[];
  colorMix: { name: string; color_name: string; count: number }[];
};

export function buildInsights(items: ClothingItem[]): WardrobeInsights {
  const total = items.length;
  const favorites = items.filter((i) => i.favorite).length;
  const totalWears = items.reduce((s, i) => s + i.wear_count, 0);
  const neverWorn = items.filter((i) => i.wear_count === 0).length;

  const byCategoryMap = new Map<string, number>();
  for (const i of items) byCategoryMap.set(i.category, (byCategoryMap.get(i.category) ?? 0) + 1);
  const byCategory = [...byCategoryMap.entries()]
    .map(([category, count]) => ({ category, label: categoryLabel(category), count }))
    .sort((a, b) => b.count - a.count);

  const sortedByWear = [...items].sort((a, b) => b.wear_count - a.wear_count || b.formality - a.formality);
  const mostWorn = sortedByWear.slice(0, 5).map((item) => ({ item, wears: item.wear_count }));
  const leastUsed = [...items]
    .sort((a, b) => a.wear_count - b.wear_count || a.created_at.localeCompare(b.created_at))
    .slice(0, 5)
    .map((item) => ({ item, wears: item.wear_count }));

  const missingEssentials = ESSENTIALS.filter((e) => !items.some((i) => e.test(i))).map(({ id, label, hint }) => ({ id, label, hint }));

  const colorCounts = new Map<string, { color_name: string; count: number }>();
  for (const i of items) {
    const c = colorCounts.get(i.color_name) ?? { color_name: i.color_name, count: 0 };
    c.count += 1;
    colorCounts.set(i.color_name, c);
  }
  const colorMix = [...colorCounts.values()]
    .sort((a, b) => b.count - a.count)
    .map((c) => ({ name: c.color_name, color_name: c.color_name, count: c.count }));

  const suggestions: WardrobeSuggestion[] = [];
  const count = (cat: string) => items.filter((i) => i.category === cat).length;
  const tops = count("tshirt") + count("shirt") + count("hoodie") + count("sweater");
  const bottoms = count("pants") + count("jeans") + count("shorts");
  const shoes = count("shoes") + count("sneakers") + count("boots");
  const outers = count("jacket") + count("coat");
  const formals = items.filter((i) => i.formality >= 3.8);

  if (total > 0) {
    if (outers === 0) {
      suggestions.push({
        title: "Add a jacket or overshirt",
        reason: "You have no outer layer, so cool days, rain and layered looks are limited.",
        category: "jacket",
        kind: "gap",
      });
    }
    if (bottoms < 2 && tops >= 2) {
      suggestions.push({
        title: "Add one or two more bottoms",
        reason: `You have ${tops} tops but only ${bottoms} bottom${bottoms === 1 ? "" : "s"}, which limits how many outfits FiTLY can vary.`,
        category: "jeans",
        kind: "gap",
      });
    }
    if (shoes < 2) {
      suggestions.push({
        title: "Add a second pair of shoes",
        reason: "One pair of shoes forces every outfit to use the same footwear. A neutral sneaker plus a smarter shoe covers most occasions.",
        category: "sneakers",
        kind: "gap",
      });
    }
    if (formals.length === 0) {
      suggestions.push({
        title: "Add a smart shirt or tailored trousers",
        reason: "No item in your wardrobe is tagged formal enough for interviews, weddings or formal events.",
        category: "shirt",
        kind: "gap",
      });
    }
    const neutralCount = items.filter((i) => NEUTRAL_COLORS.has(i.color_name)).length;
    const accentCount = total - neutralCount;
    if (neutralCount / total > 0.85) {
      suggestions.push({
        title: "Introduce one accent colour",
        reason: "Your wardrobe is almost entirely neutral. One burgundy, olive or blue piece would add contrast without breaking easy pairing.",
        category: "tshirt",
        kind: "variety",
      });
    }
    if (accentCount / total > 0.7) {
      suggestions.push({
        title: "Add a neutral base piece",
        reason: "Most of your clothes are colourful, so it is harder to anchor outfits. Black, grey, beige or navy basics will unlock more combinations.",
        category: "tshirt",
        kind: "variety",
      });
    }
    const styleSet = new Set(items.flatMap((i) => i.styles));
    if (styleSet.size <= 1 && items.length >= 4) {
      suggestions.push({
        title: "Add a piece from a second style",
        reason: `Your wardrobe only covers ${styleSet.size ? [...styleSet].join(", ") : "one style"}. One piece in another style opens new outfit directions.`,
        category: "shirt",
        kind: "variety",
      });
    }
    const topColors = new Map<string, number>();
    for (const i of items.filter((x) => ["tshirt", "shirt", "hoodie", "sweater"].includes(x.category))) {
      topColors.set(i.color_name, (topColors.get(i.color_name) ?? 0) + 1);
    }
    const topTotal = [...topColors.values()].reduce((a, b) => a + b, 0);
    const dominant = [...topColors.entries()].sort((a, b) => b[1] - a[1])[0];
    if (dominant && topTotal >= 3 && dominant[1] / topTotal >= 0.6) {
      suggestions.push({
        title: `Break up the ${dominant[0]} tops`,
        reason: `${dominant[1]} of your ${topTotal} tops are ${dominant[0]}. A top in a lighter or contrasting shade gives you more variety.`,
        category: "tshirt",
        kind: "variety",
      });
    }
    if (tops > 0 && bottoms > 0 && shoes > 0 && suggestions.length === 0) {
      suggestions.push({
        title: "Try a new direction",
        reason: `Your wardrobe already covers the basics. Experiment with a style you rarely wear, such as ${STYLES.filter((s) => s.id !== "custom").map((s) => s.label).slice(0, 6).join(", ")}.`,
        category: "accessory",
        kind: "upgrade",
      });
    }
  }

  return {
    total,
    favorites,
    totalWears,
    neverWorn,
    wearCoverage: total ? Math.round(((total - neverWorn) / total) * 100) : 0,
    byCategory,
    mostWorn,
    leastUsed,
    missingEssentials,
    suggestions,
    colorMix,
  };
}

export function colorHexSafe(name: string): string {
  return COLOR_VOCAB.find((c) => c.name === name)?.hex ?? "#8a8f98";
}
