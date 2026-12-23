import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import {
  addOutfitToCollection,
  createCollection,
  deleteCollection,
  listCollections,
  removeOutfitFromCollection,
} from "@/lib/repo";

const postSchema = z.object({ name: z.string().trim().min(1, "Give the collection a name.").max(60, "Keep the name under 60 characters.") });
const patchSchema = z.object({
  id: z.string().min(1),
  outfitId: z.string().min(1),
  action: z.enum(["add", "remove"]),
});

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ collections: listCollections(user.id) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, postSchema);
    const existing = listCollections(user.id);
    if (existing.length >= 30) throw new ApiError(400, "You can keep up to 30 collections.", "limit");
    return ok({ collection: createCollection(user.id, body.name) }, 201);
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, patchSchema);
    const done =
      body.action === "add"
        ? addOutfitToCollection(user.id, body.id, body.outfitId)
        : removeOutfitFromCollection(user.id, body.id, body.outfitId);
    if (!done) throw new ApiError(404, "Collection or outfit not found.", "not_found");
    return ok({ collections: listCollections(user.id) });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!id) throw new ApiError(400, "Pick a collection to delete.");
    if (!deleteCollection(user.id, id)) throw new ApiError(404, "Collection not found.", "not_found");
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
