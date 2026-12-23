import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { createCommunityPost, getCommunityPosts } from "@/lib/repo";

const createSchema = z
  .object({
    outfitId: z.string().min(1, "Choose an outfit to share."),
    caption: z.string().trim().max(280, "Keep the caption under 280 characters.").default(""),
    style: z.string().trim().max(40).optional(),
    occasion: z.string().trim().max(40).optional(),
  })
  .strict();

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const mine = new URL(req.url).searchParams.get("mine") === "1";
    return ok({ posts: getCommunityPosts(user.id, { mine, limit: 60 }) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`community-post:${user.id}`, 20, 60 * 60 * 1000);
    const body = await readJson(req, createSchema);
    const result = createCommunityPost(user.id, {
      outfitId: body.outfitId,
      caption: body.caption,
      style: body.style ?? "",
      occasion: body.occasion ?? "",
    });
    if (!result) throw new ApiError(404, "That outfit was not found in your account.", "not_found");
    return ok(result, result.updated ? 200 : 201);
  } catch (e) {
    return fail(e);
  }
}
