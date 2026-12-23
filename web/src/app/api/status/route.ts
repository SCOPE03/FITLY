import { aiDailyLimit, canUseAi, getAiStatus } from "@/lib/ai";
import { fail, ok, requireUser } from "@/lib/http";
import { aiUsageSummary } from "@/lib/repo";

export async function GET() {
  try {
    const user = await requireUser();
    const status = await getAiStatus();
    const quota = canUseAi(user.id);
    return ok({
      aiStatus: status,
      quota: { allowed: quota.allowed, remaining: quota.remaining, limit: quota.limit || aiDailyLimit() },
      usage: aiUsageSummary(user.id),
    });
  } catch (e) {
    return fail(e);
  }
}
