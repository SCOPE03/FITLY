import { z } from "zod";
import { deleteAllSessions, hashPassword, hashToken } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { ApiError, assertSameOrigin, fail, ok, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { updateUserPassword } from "@/lib/repo";

const schema = z.object({
  token: z.string().min(10, "Reset link is not valid."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(200)
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .regex(/\d/, "Include at least one number."),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`reset:${clientKey(req)}`, 15, 15 * 60 * 1000);
    const body = await readJson(req, schema);
    const tokenHash = hashToken(body.token);
    const row = get<{ user_id: string; expires_at: string; used: number }>(
      "SELECT user_id, expires_at, used FROM password_resets WHERE token_hash = ?",
      tokenHash,
    );
    if (!row || row.used || row.expires_at < nowIso()) {
      throw new ApiError(400, "This reset link is invalid or has expired. Request a new one.", "bad_token");
    }
    updateUserPassword(row.user_id, hashPassword(body.password));
    run("UPDATE password_resets SET used = 1 WHERE token_hash = ?", tokenHash);
    run("DELETE FROM password_resets WHERE user_id = ?", row.user_id);
    deleteAllSessions(row.user_id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
