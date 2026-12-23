import { z } from "zod";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { listCalendar, scheduleOutfit, unschedule } from "@/lib/repo";

const iso = /^\d{4}-\d{2}-\d{2}$/;

const postSchema = z.object({
  date: z.string().regex(iso, "Use the date format YYYY-MM-DD."),
  outfitId: z.string().min(1, "Pick an outfit to schedule."),
  occasion: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    let from = url.searchParams.get("from") ?? "";
    let to = url.searchParams.get("to") ?? "";
    if (!iso.test(from) || !iso.test(to)) {
      const month = url.searchParams.get("month") ?? new Date().toLocaleDateString("en-CA").slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) throw new ApiError(400, "Month must use the format YYYY-MM.");
      const [y, m] = month.split("-").map(Number);
      from = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
      to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    }
    return ok({ entries: listCalendar(user.id, from, to) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, postSchema);
    const entry = scheduleOutfit(user.id, body.date, body.outfitId, body.occasion ?? "", body.notes ?? "");
    if (!entry) throw new ApiError(404, "That outfit is not in your saved outfits.", "not_found");
    return ok({ entry }, 201);
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const url = new URL(req.url);
    const target = url.searchParams.get("id") || url.searchParams.get("date") || "";
    if (!target) throw new ApiError(400, "Pick a planned day to remove.");
    const removed = unschedule(user.id, target);
    if (!removed) throw new ApiError(404, "No plan found for that day.", "not_found");
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
