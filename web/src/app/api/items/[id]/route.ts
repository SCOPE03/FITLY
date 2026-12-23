import { z } from "zod";
import {
  CATEGORIES,
  CATEGORY_PRIORS,
  COLOR_NAMES,
  FITS,
  MATERIALS,
  PATTERNS,
  SEASONS,
  STYLES,
} from "@/lib/catalog";
import { colorHexForName } from "@/lib/color";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { deleteItemImages } from "@/lib/image";
import { deleteItem, getItem, getItemRow, listItems, updateItem } from "@/lib/repo";
import { findMatches } from "@/lib/styling/engine";

const ids = (arr: readonly { id: string }[]) => arr.map((x) => x.id) as [string, ...string[]];

const patchSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(80).optional(),
    category: z.enum(ids(CATEGORIES)).optional(),
    color_name: z.enum(ids(COLOR_NAMES.map((c) => ({ id: c })))).optional(),
    secondary_colors: z.array(z.string()).max(5).optional(),
    pattern: z.enum(PATTERNS).optional(),
    material: z.enum(MATERIALS).optional(),
    styles: z.array(z.enum(ids(STYLES))).max(6).optional(),
    seasons: z.array(z.enum(ids(SEASONS))).max(4).optional(),
    warmth: z.number().min(1).max(5).optional(),
    formality: z.number().min(1).max(5).optional(),
    fit: z.enum(FITS).optional(),
    notes: z.string().max(600).optional(),
    favorite: z.boolean().optional(),
  })
  .strict();

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const item = getItem(user.id, id);
    if (!item) throw new ApiError(404, "This item is not in your wardrobe.", "not_found");
    const matches = findMatches(item, listItems(user.id), 4).map((m) => ({ item: m.item, score: m.score, reason: m.reason }));
    return ok({ item, matches });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    const existing = getItem(user.id, id);
    if (!existing) throw new ApiError(404, "This item is not in your wardrobe.", "not_found");
    const body = await readJson(req, patchSchema);
    if (Object.keys(body).length === 0) throw new ApiError(400, "Nothing to update.");

    const patch: Record<string, unknown> = { ...body };
    if (body.color_name) {
      patch.color_hex = colorHexForName(body.color_name);
    }
    if (body.secondary_colors) {
      patch.secondary_colors = body.secondary_colors.filter((c) => COLOR_NAMES.includes(c));
    }
    // Switching category on an estimated item should refresh its category priors.
    if (body.category && body.category !== existing.category && existing.analysis_source !== "ai" && existing.analysis_source !== "manual") {
      const prior = CATEGORY_PRIORS[body.category] ?? CATEGORY_PRIORS.other;
      if (body.styles === undefined) patch.styles = prior.styles;
      if (body.seasons === undefined) patch.seasons = prior.seasons;
      if (body.warmth === undefined) patch.warmth = prior.warmth;
      if (body.formality === undefined) patch.formality = prior.formality;
      if (body.fit === undefined) patch.fit = prior.fit;
    }
    const editableKeys = ["name", "category", "color_name", "secondary_colors", "pattern", "material", "styles", "seasons", "warmth", "formality", "fit"];
    if (editableKeys.some((k) => body[k as keyof typeof body] !== undefined)) {
      patch.analysis_source = "manual";
    }
    const updated = updateItem(user.id, id, patch);
    return ok({ item: updated });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    const row = getItemRow(user.id, id);
    if (!row) throw new ApiError(404, "This item is not in your wardrobe.", "not_found");
    deleteItem(user.id, id);
    deleteItemImages(user.id, id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
