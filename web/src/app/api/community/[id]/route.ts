import { ApiError, assertSameOrigin, fail, ok, requireUser } from "@/lib/http";
import { deleteCommunityPost } from "@/lib/repo";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await params;
    if (!deleteCommunityPost(user.id, id)) throw new ApiError(404, "Shared look not found.", "not_found");
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
