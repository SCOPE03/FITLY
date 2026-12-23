import { ApiError, assertSameOrigin, fail, ok, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { toggleCommunityLike } from "@/lib/repo";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`community-like:${user.id}`, 240, 10 * 60 * 1000);
    const { id } = await params;
    const result = toggleCommunityLike(user.id, id);
    if (!result) throw new ApiError(404, "Shared look not found.", "not_found");
    return ok(result);
  } catch (e) {
    return fail(e);
  }
}
