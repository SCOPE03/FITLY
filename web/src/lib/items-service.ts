import { CATEGORIES, CATEGORY_PRIORS, COLOR_NAMES, FITS, MATERIALS, PATTERNS, SEASONS, STYLES, categoryLabel } from "./catalog";
import { colorHexForName, nearestColorName, normalizeHex } from "./color";
import { newId } from "./db";
import { analyzeImageWithService, buildAiMeta } from "./ai";
import { processImage, deleteItemImages } from "./image";
import { createItem, findDuplicateItem } from "./repo";
import type { ClothingItem } from "./types";

const VALID_CATEGORIES = new Set<string>(CATEGORIES.map((c) => c.id));
const VALID_STYLES = new Set<string>(STYLES.map((s) => s.id));
const VALID_SEASONS = new Set<string>(SEASONS.map((s) => s.id));
const VALID_FITS = new Set<string>(FITS as readonly string[]);
const VALID_MATERIALS = new Set<string>(MATERIALS as readonly string[]);
const PATTERN_ALIASES: Record<string, string> = {
  "color block": "colour block",
  "color-block": "colour block",
  "colour-block": "colour block",
  checks: "check",
  checked: "check",
  tartan: "plaid",
  leopard: "animal print",
  zebra: "animal print",
  "tie dye": "tie-dye",
  tie_dye: "tie-dye",
  "polka-dot": "polka dot",
};
const VALID_PATTERNS = new Set<string>(PATTERNS as readonly string[]);

function normalizePattern(p: string | undefined): string {
  if (!p) return "solid";
  const key = p.trim().toLowerCase();
  const mapped = PATTERN_ALIASES[key] ?? key;
  return VALID_PATTERNS.has(mapped) ? mapped : "solid";
}

function normalizeMaterial(m: string | undefined): string {
  if (!m) return "unknown";
  const key = m.trim().toLowerCase();
  if (VALID_MATERIALS.has(key)) return key;
  if (/cotton|jersey/.test(key)) return "cotton";
  if (/denim/.test(key)) return "denim";
  if (/wool|cashmere|merino/.test(key)) return "wool";
  if (/leather/.test(key)) return "leather";
  if (/nylon|waterproof|technical/.test(key)) return "nylon";
  if (/polyester/.test(key)) return "polyester";
  if (/fleece/.test(key)) return "fleece";
  if (/knit/.test(key)) return "knit";
  if (/linen/.test(key)) return "linen";
  if (/canvas/.test(key)) return "canvas";
  if (/silk|satin/.test(key)) return "silk";
  if (/suede/.test(key)) return "suede";
  return "unknown";
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export type IngestInput = {
  userId: string;
  buffer: Buffer;
  mime: string;
  originalName?: string;
  categoryHint?: string;
  nameHint?: string;
  useAi?: boolean;
};

export type IngestResult =
  | { status: "created"; item: ClothingItem; notice?: string }
  | { status: "duplicate"; existing: ClothingItem };

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function ingestUpload(input: IngestInput): Promise<IngestResult> {
  const { userId } = input;
  const itemId = newId();
  const processed = await processImage(input.buffer, userId, itemId);
  const duplicate = findDuplicateItem(userId, processed.hash);
  if (duplicate) {
    deleteItemImages(userId, itemId);
    return { status: "duplicate", existing: duplicate };
  }

  const analysis = await analyzeImageWithService({
    userId,
    buffer: input.buffer,
    mime: input.mime,
    categoryHint: input.categoryHint,
  });

  const aiResult = analysis?.ai ? analysis.result : undefined;
  const palette = analysis?.local?.palette?.length ? analysis.local.palette : processed.palette;

  // Colour: prefer the vision model's named colour, else the locally extracted dominant colour.
  let colorName = "";
  let colorHex = "";
  if (aiResult?.color_hex) {
    const hex = normalizeHex(aiResult.color_hex);
    if (hex) {
      colorHex = nearestColorName(hex).hex;
      colorName = aiResult.color_name && COLOR_NAMES.includes(aiResult.color_name.toLowerCase())
        ? aiResult.color_name.toLowerCase()
        : nearestColorName(hex).name;
    }
  } else if (aiResult?.color_name && COLOR_NAMES.includes(aiResult.color_name.toLowerCase())) {
    colorName = aiResult.color_name.toLowerCase();
  }
  if (!colorName) {
    const top = palette[0]?.hex ?? "#8a8f98";
    const named = nearestColorName(top);
    colorName = named.name;
    colorHex = named.hex;
  }
  // Store the canonical hex for the colour name so swatches stay consistent in the UI.
  colorHex = colorHexForName(colorName);

  const secondaryColors = [...new Set(palette.slice(1, 4).map((p) => nearestColorName(p.hex).name))].filter((n) => n !== colorName).slice(0, 3);

  let category = "other";
  if (aiResult?.category && VALID_CATEGORIES.has(aiResult.category)) category = aiResult.category;
  else if (input.categoryHint && VALID_CATEGORIES.has(input.categoryHint) && input.categoryHint !== "other") category = input.categoryHint;
  else if (input.categoryHint && VALID_CATEGORIES.has(input.categoryHint)) category = input.categoryHint;

  const prior = CATEGORY_PRIORS[category] ?? CATEGORY_PRIORS.other;
  const aiStyles = (aiResult?.styles ?? []).filter((s) => VALID_STYLES.has(s));
  const aiSeasons = (aiResult?.seasons ?? []).filter((s) => VALID_SEASONS.has(s));
  const useAiMetadata = !!aiResult && (aiResult.category ? true : aiStyles.length > 0);

  const styles = useAiMetadata && aiStyles.length ? aiStyles : prior.styles;
  const seasons = useAiMetadata && aiSeasons.length ? aiSeasons : prior.seasons;
  const warmth = clamp(Number(aiResult?.warmth ?? prior.warmth) || prior.warmth, 1, 5);
  const formality = clamp(Number(aiResult?.formality ?? prior.formality) || prior.formality, 1, 5);
  const fit = aiResult?.fit && VALID_FITS.has(aiResult.fit) ? aiResult.fit : prior.fit;
  const pattern = normalizePattern(useAiMetadata ? aiResult?.pattern : undefined);
  const material = normalizeMaterial(useAiMetadata ? aiResult?.material : undefined);

  let analysisSource: "ai" | "local_cv" | "category_prior" = "category_prior";
  let provider = "";
  let confidence: number | null = null;
  if (useAiMetadata) {
    analysisSource = "ai";
    provider = analysis?.provider ?? "gemini";
    confidence = typeof aiResult?.confidence === "number" ? clamp(aiResult.confidence, 0, 1) : null;
  } else if (palette.length) {
    analysisSource = "local_cv";
    provider = "local_cv";
  }

  const fallbackName = `${titleCase(colorName)} ${category === "other" ? "item" : categoryLabel(category).toLowerCase()}`;
  const name = (input.nameHint?.trim() || (useAiMetadata ? aiResult?.name?.trim() : "") || fallbackName).slice(0, 80);

  let notice: string | undefined;
  if (!analysis) {
    notice = "Colour was extracted on this device. The AI analysis service is not reachable, so category, style and season are estimates — edit them if needed.";
  } else if (analysis.notice) {
    notice = analysis.notice;
  } else if (!useAiMetadata) {
    notice = "Colours were recognised locally. Category, style and season are estimates from the selected category — edit them anytime.";
  }

  const item = createItem(userId, {
    id: itemId,
    name,
    category,
    color_name: colorName,
    color_hex: colorHex,
    secondary_colors: secondaryColors,
    pattern,
    material,
    styles,
    seasons,
    warmth,
    formality,
    fit,
    notes: "",
    analysis_source: analysisSource,
    analysis_provider: provider,
    ai_confidence: confidence,
    ai_meta: buildAiMeta(aiResult, palette),
    image_hash: processed.hash,
    image_full: processed.fullFile,
    image_thumb: processed.thumbFile,
  });

  return { status: "created", item, notice };
}
