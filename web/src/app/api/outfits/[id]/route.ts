import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import {
  addFeedback,
  deleteOutfit,
  getLatestFeedback,
  getOutfit,
  markOutfitWorn,
  setSavedOutfit,
} from "@/lib/repo";
import { run } from "@/lib/db";

const patchSchema = z
  .object({
    saved: z.boolean().optional(),
    name: z.string().trim().min(1).max(100).optional(),
    rating: z.union([z.literal(-1), z.literal(0), z.literal(1)]).optional(),
    feedbackNote: z.string().max(500).optional(),
  })
  .strict();

const wearSchema = z.object({
  wornOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date format YYYY-MM-DD.").optional(),
  notes: z.string().max(300).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const outfit = getOutfit(user.id, id);
    if (!outfit) throw new ApiError(404, "Outfit not found.", "not_found");
    return ok({ outfit, feedback: getLatestFeedback(user.id, id) });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    const outfit = getOutfit(user.id, id);
    if (!outfit) throw new ApiError(404, "Outfit not found.", "not_found");
    const body = await readJson(req, patchSchema);
    if (body.saved !== undefined) setSavedOutfit(user.id, id, body.saved);
    if (body.name !== undefined) run("UPDATE outfits SET name = ? WHERE id = ? AND user_id = ?", body.name, id, user.id);
    if (body.rating !== undefined) addFeedback(user.id, id, body.rating, body.feedbackNote ?? "");
    return ok({ outfit: getOutfit(user.id, id), feedback: getLatestFeedback(user.id, id) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request, { params }: Params) {
  // Mark an outfit as worn today (or a chosen date).
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req, wearSchema);
    const outfit = getOutfit(user.id, id);
    if (!outfit) throw new ApiError(404, "Outfit not found.", "not_found");
    const wornOn = body.wornOn ?? new Date().toLocaleDateString("en-CA");
    markOutfitWorn(user.id, id, wornOn, body.notes ?? "");
    return ok({ ok: true, wornOn });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    if (!deleteOutfit(user.id, id)) throw new ApiError(404, "Outfit not found.", "not_found");
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
