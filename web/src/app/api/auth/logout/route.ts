import { cookies } from "next/headers";
import { SESSION_COOKIE, clearSessionCookie, deleteSession, isSecureRequest } from "@/lib/auth";
import { assertSameOrigin, fail, ok } from "@/lib/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) deleteSession(token);
    const res = ok({ ok: true });
    clearSessionCookie(res, isSecureRequest(req));
    return res;
  } catch (e) {
    return fail(e);
  }
}
