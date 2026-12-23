import { z } from "zod";
import { createSession, createUser, findUserByEmail, isSecureRequest, setSessionCookie } from "@/lib/auth";
import { ApiError, assertSameOrigin, fail, ok, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(200)
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .regex(/\d/, "Include at least one number."),
  name: z.string().trim().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`signup:${clientKey(req)}`, 8, 60 * 60 * 1000);
    const body = await readJson(req, schema);
    if (findUserByEmail(body.email)) {
      throw new ApiError(409, "An account with this email already exists. Try signing in.", "email_taken");
    }
    const user = createUser(body.email, body.password, body.name || body.email.split("@")[0]);
    const { token, expiresAt } = createSession(user.id);
    const res = ok({ user }, 201);
    setSessionCookie(res, token, expiresAt, isSecureRequest(req));
    return res;
  } catch (e) {
    return fail(e);
  }
}
