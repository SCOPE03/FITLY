import { fail, ok, requireUser } from "@/lib/http";
import { buildInsights } from "@/lib/insights";
import { listItems } from "@/lib/repo";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ insights: buildInsights(listItems(user.id)) });
  } catch (e) {
    return fail(e);
  }
}
