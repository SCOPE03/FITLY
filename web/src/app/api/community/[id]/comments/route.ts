import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { addCommunityComment, deleteCommunityComment, getCommunityComments, getCommunityPost } from "@/lib/repo";

const commentSchema = z
  .object({
    body: z.string().trim().min(1, "Write a comment first.").max(240, "Keep comments under 240 characters."),
  })
  .strict();

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    if (!getCommunityPost(user.id, id)) throw new ApiError(404, "Shared look not found.", "not_found");
    return ok({ comments: getCommunityComments(user.id, id) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`community-comment:${user.id}`, 40, 10 * 60 * 1000);
    const { id } = await params;
    const body = await readJson(req, commentSchema);
    const comment = addCommunityComment(user.id, id, body.body);
    if (!comment) throw new ApiError(404, "Shared look not found.", "not_found");
    return ok({ comment }, 201);
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    const commentId = new URL(req.url).searchParams.get("commentId") ?? "";
    if (!commentId) throw new ApiError(400, "Missing comment id.", "validation");
    if (!deleteCommunityComment(user.id, id, commentId)) {
      throw new ApiError(404, "Comment not found or not yours to delete.", "not_found");
    }
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
