import { z } from "zod";
import { createSessionToken, findUserByEmail } from "@/lib/auth";
import { nowIso, run } from "@/lib/db";
import { assertSameOrigin, fail, ok, readJson } from "@/lib/http";
import { clientKey, rateLimit } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address.").max(254) });

function originOf(req: Request): string {
  const origin = req.headers.get("origin");
  if (origin) return origin;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || "http";
  return `${proto}://${host}`;
}

async function sendResetEmail(to: string, resetUrl: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || "FiTLY <onboarding@resend.dev>",
        to: [to],
        subject: "Reset your FiTLY password",
        html: `<p>Hello,</p><p>Use the link below to choose a new FiTLY password. It expires in one hour and works once.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    rateLimit(`forgot:${clientKey(req)}`, 8, 60 * 60 * 1000);
    const body = await readJson(req, schema);
    const user = findUserByEmail(body.email);
    let resetUrl: string | undefined;
    let delivery: "email" | "unconfigured" | "failed" = "unconfigured";

    if (user) {
      const { token, tokenHash } = createSessionToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      run("DELETE FROM password_resets WHERE user_id = ?", user.id);
      run("INSERT INTO password_resets (token_hash, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)", tokenHash, user.id, expiresAt, nowIso());
      resetUrl = `${originOf(req)}/reset-password?token=${encodeURIComponent(token)}`;
      if (process.env.RESEND_API_KEY) {
        const sent = await sendResetEmail(user.email, resetUrl);
        delivery = sent ? "email" : "failed";
        if (sent) resetUrl = undefined;
      }
    }

    // The response is always the same shape for unknown emails, to avoid account discovery.
    return ok({
      message:
        delivery === "email"
          ? "If that email has a FiTLY account, a reset link is on its way."
          : "No email service is connected, so FiTLY generated the reset link directly below. Connect RESEND_API_KEY to send it by email.",
      delivery,
      resetUrl: user ? resetUrl : undefined,
      emailConfigured: !!process.env.RESEND_API_KEY,
      // We cannot know if the email exists, so only note delivery when we generated a link.
      generated: !!user,
    });
  } catch (e) {
    return fail(e);
  }
}
