import { fail, ok, requireUser } from "@/lib/http";
import { listOutfits } from "@/lib/repo";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const outfits = listOutfits(user.id, {
      saved: url.searchParams.get("saved") === "1",
      limit: Math.min(200, Number(url.searchParams.get("limit") ?? 100) || 100),
      source: url.searchParams.get("source") ?? undefined,
    });
    return ok({ outfits });
  } catch (e) {
    return fail(e);
  }
}
