import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { setCommunityHidden } from "@/lib/repo";

const hideSchema = z
  .object({
    targetType: z.enum(["post", "comment"]),
    targetId: z.string().min(1).max(64),
    hide: z.boolean().default(true),
  })
  .strict();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`community-hide:${user.id}`, 240, 10 * 60 * 1000);
    const body = await readJson(req, hideSchema);
    const result = setCommunityHidden(user.id, body.targetType, body.targetId, body.hide);
    if (!result) throw new ApiError(404, "That post or comment no longer exists.", "not_found");
    return ok({ hidden: result.hidden });
  } catch (e) {
    return fail(e);
  }
}
