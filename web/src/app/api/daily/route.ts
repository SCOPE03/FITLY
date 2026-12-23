import { fail, ok, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { getOrRefreshDaily } from "@/lib/styling/service";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const refresh = new URL(req.url).searchParams.get("refresh") === "1";
    if (refresh) rateLimit(`daily-refresh:${user.id}`, 40, 60 * 60 * 1000);
    const result = await getOrRefreshDaily(user.id, refresh);
    return ok(result);
  } catch (e) {
    return fail(e);
  }
}
