import { z } from "zod";
import { createSession, findUserByEmail, isSecureRequest, setSessionCookie, verifyPassword } from "@/lib/auth";
import { ApiError, assertSameOrigin, fail, ok, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Enter your password.").max(200),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = clientKey(req);
    rateLimit(`login-ip:${ip}`, 30, 5 * 60 * 1000);
    const body = await readJson(req, schema);
    rateLimit(`login-email:${body.email.toLowerCase()}`, 10, 5 * 60 * 1000);
    const user = findUserByEmail(body.email);
    if (!user || !verifyPassword(body.password, user.password_hash)) {
      throw new ApiError(401, "Email or password is incorrect.", "bad_credentials");
    }
    const { token, expiresAt } = createSession(user.id);
    const res = ok({ user: { id: user.id, email: user.email, name: user.name, created_at: user.created_at } });
    setSessionCookie(res, token, expiresAt, isSecureRequest(req));
    return res;
  } catch (e) {
    return fail(e);
  }
}
