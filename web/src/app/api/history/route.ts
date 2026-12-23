import { ApiError, assertSameOrigin, fail, ok, requireUser } from "@/lib/http";
import { deleteHistoryEntry, listHistory } from "@/lib/repo";

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ history: listHistory(user.id, 100) });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!id) throw new ApiError(400, "Pick a history entry to remove.");
    if (!deleteHistoryEntry(user.id, id)) throw new ApiError(404, "History entry not found.", "not_found");
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
