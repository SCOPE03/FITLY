// Shared fashion vocabulary used by the UI, the outfit engine, and the AI prompts.

export const CATEGORIES = [
  { id: "tshirt", label: "T-shirt", plural: "T-shirts", role: "top" },
  { id: "shirt", label: "Shirt", plural: "Shirts", role: "top" },
  { id: "hoodie", label: "Hoodie", plural: "Hoodies", role: "top" },
  { id: "sweater", label: "Sweater", plural: "Sweaters", role: "top" },
  { id: "jacket", label: "Jacket", plural: "Jackets", role: "outer" },
  { id: "coat", label: "Coat", plural: "Coats", role: "outer" },
  { id: "pants", label: "Pants", plural: "Pants", role: "bottom" },
  { id: "jeans", label: "Jeans", plural: "Jeans", role: "bottom" },
  { id: "shorts", label: "Shorts", plural: "Shorts", role: "bottom" },
  { id: "shoes", label: "Shoes", plural: "Shoes", role: "shoes" },
  { id: "sneakers", label: "Sneakers", plural: "Sneakers", role: "shoes" },
  { id: "boots", label: "Boots", plural: "Boots", role: "shoes" },
  { id: "accessory", label: "Accessory", plural: "Accessories", role: "accessory" },
  { id: "other", label: "Other clothing", plural: "Other clothing", role: "other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type ItemRole = "top" | "bottom" | "outer" | "shoes" | "accessory" | "other";

export const CATEGORY_MAP: Record<string, { label: string; plural: string; role: ItemRole }> =
  Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function categoryLabel(id: string): string {
  return CATEGORY_MAP[id]?.label ?? "Other clothing";
}

export function categoryRole(id: string): ItemRole {
  return CATEGORY_MAP[id]?.role ?? "other";
}

export const STYLES = [
  { id: "streetwear", label: "Streetwear" },
  { id: "casual", label: "Casual" },
  { id: "smart-casual", label: "Smart casual" },
  { id: "formal", label: "Formal" },
  { id: "minimalist", label: "Minimalist" },
  { id: "old-money", label: "Old money" },
  { id: "sporty", label: "Sporty" },
  { id: "business-casual", label: "Business casual" },
  { id: "vintage", label: "Vintage" },
  { id: "modern", label: "Modern fashion" },
  { id: "custom", label: "Custom style" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];
export const STYLE_MAP = Object.fromEntries(STYLES.map((s) => [s.id, s.label]));

export const OCCASIONS = [
  { id: "everyday", label: "Everyday", formality: 2 },
  { id: "office", label: "Office / work", formality: 3.3 },
  { id: "business", label: "Business meeting", formality: 3.8 },
  { id: "interview", label: "Interview", formality: 4.2 },
  { id: "formal-event", label: "Formal event", formality: 4.6 },
  { id: "wedding", label: "Wedding guest", formality: 4.4 },
  { id: "date", label: "Date night", formality: 3 },
  { id: "party", label: "Party", formality: 2.8 },
  { id: "travel", label: "Travel", formality: 2.2 },
  { id: "sport", label: "Sport / gym", formality: 1.4 },
  { id: "vacation", label: "Vacation", formality: 1.8 },
] as const;
export type OccasionId = (typeof OCCASIONS)[number]["id"];
export const OCCASION_MAP = Object.fromEntries(OCCASIONS.map((o) => [o.id, o]));

export const SEASONS = [
  { id: "spring", label: "Spring" },
  { id: "summer", label: "Summer" },
  { id: "autumn", label: "Autumn" },
  { id: "winter", label: "Winter" },
] as const;
export type SeasonId = (typeof SEASONS)[number]["id"];

export function seasonForDate(date = new Date()): SeasonId {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "autumn";
  return "winter";
}

export const FITS = ["slim", "regular", "relaxed", "oversized"] as const;
export type FitId = (typeof FITS)[number];

export const PATTERNS = [
  "solid",
  "striped",
  "plaid",
  "check",
  "graphic",
  "floral",
  "polka dot",
  "camo",
  "tie-dye",
  "animal print",
  "colour block",
  "textured",
  "other",
] as const;

export const MATERIALS = [
  "cotton",
  "linen",
  "denim",
  "wool",
  "leather",
  "suede",
  "nylon",
  "polyester",
  "fleece",
  "knit",
  "canvas",
  "silk",
  "other",
  "unknown",
] as const;

// Colour vocabulary: name -> hex. Used for colour naming, preference matching and display.
export const COLOR_VOCAB: { name: string; hex: string }[] = [
  { name: "black", hex: "#111111" },
  { name: "charcoal", hex: "#34383d" },
  { name: "grey", hex: "#8a8f98" },
  { name: "light grey", hex: "#c9ccd1" },
  { name: "white", hex: "#f6f6f3" },
  { name: "cream", hex: "#eee4d0" },
  { name: "beige", hex: "#d8c3a5" },
  { name: "tan", hex: "#c19a6b" },
  { name: "camel", hex: "#b08d57" },
  { name: "brown", hex: "#6f4e37" },
  { name: "dark brown", hex: "#3e2a20" },
  { name: "burgundy", hex: "#6e1f2e" },
  { name: "red", hex: "#c0392b" },
  { name: "coral", hex: "#e2725b" },
  { name: "orange", hex: "#e67e22" },
  { name: "mustard", hex: "#d4a017" },
  { name: "yellow", hex: "#f1c40f" },
  { name: "olive", hex: "#6b705c" },
  { name: "green", hex: "#2e7d4f" },
  { name: "emerald", hex: "#0f6b4f" },
  { name: "teal", hex: "#1f8a8a" },
  { name: "light blue", hex: "#8fb8de" },
  { name: "blue", hex: "#2f5da8" },
  { name: "navy", hex: "#1b2a4a" },
  { name: "purple", hex: "#6b3fa0" },
  { name: "lavender", hex: "#b8a1d9" },
  { name: "pink", hex: "#e8a0b4" },
  { name: "hot pink", hex: "#d63384" },
];

export const COLOR_NAMES = COLOR_VOCAB.map((c) => c.name);

export const NEUTRAL_COLORS = new Set([
  "black",
  "charcoal",
  "grey",
  "light grey",
  "white",
  "cream",
  "beige",
  "tan",
  "camel",
  "brown",
  "dark brown",
  "navy",
  "olive",
]);

export type CategoryPrior = {
  warmth: number; // 1 (very light) .. 5 (very warm)
  formality: number; // 1 (very casual) .. 5 (black tie)
  styles: string[];
  seasons: SeasonId[];
  fit: FitId;
};

// Coarse priors derived from the category. Used only when AI analysis is not available;
// they are clearly marked as estimates and the user can edit every field.
export const CATEGORY_PRIORS: Record<string, CategoryPrior> = {
  tshirt: { warmth: 2, formality: 2, styles: ["casual", "streetwear", "minimalist", "sporty"], seasons: ["spring", "summer", "autumn"], fit: "regular" },
  shirt: { warmth: 3, formality: 3, styles: ["smart-casual", "business-casual", "formal", "old-money", "minimalist"], seasons: ["spring", "summer", "autumn"], fit: "regular" },
  hoodie: { warmth: 4, formality: 1.5, styles: ["casual", "streetwear", "sporty"], seasons: ["spring", "autumn", "winter"], fit: "relaxed" },
  sweater: { warmth: 4, formality: 3, styles: ["smart-casual", "old-money", "minimalist", "vintage"], seasons: ["autumn", "winter"], fit: "regular" },
  jacket: { warmth: 4, formality: 2.5, styles: ["casual", "streetwear", "smart-casual", "vintage", "modern"], seasons: ["spring", "autumn", "winter"], fit: "regular" },
  coat: { warmth: 5, formality: 4, styles: ["formal", "old-money", "business-casual", "smart-casual"], seasons: ["autumn", "winter"], fit: "regular" },
  pants: { warmth: 3, formality: 2.6, styles: ["casual", "smart-casual", "minimalist", "streetwear", "business-casual"], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
  jeans: { warmth: 3, formality: 2, styles: ["casual", "streetwear", "smart-casual", "vintage"], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
  shorts: { warmth: 1, formality: 1.5, styles: ["casual", "sporty", "streetwear"], seasons: ["spring", "summer"], fit: "regular" },
  shoes: { warmth: 2, formality: 3, styles: ["smart-casual", "formal", "business-casual", "old-money"], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
  sneakers: { warmth: 2, formality: 1.5, styles: ["casual", "streetwear", "sporty", "minimalist"], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
  boots: { warmth: 4, formality: 3, styles: ["smart-casual", "streetwear", "vintage", "old-money"], seasons: ["autumn", "winter"], fit: "regular" },
  accessory: { warmth: 1, formality: 2.5, styles: [], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
  other: { warmth: 3, formality: 2.5, styles: [], seasons: ["spring", "summer", "autumn", "winter"], fit: "regular" },
};

export const ESSENTIALS: { id: string; label: string; hint: string; test: (i: { category: string; color_name: string }) => boolean }[] = [
  { id: "white-tee", label: "A white or cream T-shirt", hint: "The most useful layering base you can own.", test: (i) => i.category === "tshirt" && ["white", "cream", "light grey"].includes(i.color_name) },
  { id: "dark-jeans", label: "Dark jeans or trousers", hint: "Anchors casual and smart-casual looks.", test: (i) => ["jeans", "pants"].includes(i.category) && ["black", "charcoal", "navy", "dark brown", "grey"].includes(i.color_name) },
  { id: "white-sneakers", label: "Clean white sneakers", hint: "Works with almost every casual outfit.", test: (i) => i.category === "sneakers" && ["white", "cream", "light grey"].includes(i.color_name) },
  { id: "dark-shoes", label: "Smart dark shoes or boots", hint: "Lifts an outfit for work and evenings.", test: (i) => ["shoes", "boots"].includes(i.category) && ["black", "dark brown", "brown"].includes(i.color_name) },
  { id: "overshirt", label: "A jacket or overshirt", hint: "Adds structure and warmth in layers.", test: (i) => ["jacket", "coat"].includes(i.category) },
  { id: "formal-shirt", label: "A crisp collared shirt", hint: "Needed for formal and business occasions.", test: (i) => i.category === "shirt" },
];

export const MODEL_PRESETS = {
  gender: ["woman", "man", "androgynous"],
  body: ["slim", "athletic", "average", "curvy", "tall"],
  pose: ["relaxed standing", "confident editorial", "walking", "hand in pocket"],
  background: ["warm studio", "city street", "minimal white wall", "soft daylight room"],
} as const;
