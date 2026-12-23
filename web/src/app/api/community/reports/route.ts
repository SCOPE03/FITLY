import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { reportCommunityContent } from "@/lib/repo";

const reportSchema = z
  .object({
    targetType: z.enum(["post", "comment"]),
    targetId: z.string().min(1).max(64),
    reason: z.enum(["spam", "harassment", "unsafe", "stolen", "other"]),
  })
  .strict();

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`community-report:${user.id}`, 30, 60 * 60 * 1000);
    const body = await readJson(req, reportSchema);
    const result = reportCommunityContent(user.id, body.targetType, body.targetId, body.reason);
    if (!result) throw new ApiError(404, "That post or comment no longer exists.", "not_found");
    return ok({ reported: true, hidden: result.hidden }, 201);
  } catch (e) {
    return fail(e);
  }
}
