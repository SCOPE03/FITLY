import { z } from "zod";
import { assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { clearStylistMessages, listStylistMessages } from "@/lib/repo";
import { runStylist } from "@/lib/stylist";

const schema = z.object({ message: z.string().trim().min(1, "Write a message first.").max(1000, "Keep messages under 1000 characters.") });

export async function GET() {
  try {
    const user = await requireUser();
    return ok({ messages: listStylistMessages(user.id) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    rateLimit(`stylist:${user.id}`, 60, 60 * 60 * 1000);
    const body = await readJson(req, schema);
    const result = await runStylist(user.id, body.message);
    return ok(result);
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    clearStylistMessages(user.id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
