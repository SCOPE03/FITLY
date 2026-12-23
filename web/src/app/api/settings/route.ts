import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { aiDailyLimit, getAiStatus } from "@/lib/ai";
import {
  clearSessionCookie,
  createSession,
  deleteAllSessions,
  hashPassword,
  isSecureRequest,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { uploadsDir } from "@/lib/db";
import { ApiError, assertSameOrigin, fail, ok, readJson, requireUser } from "@/lib/http";
import {
  aiUsageSummary,
  deleteUserAccount,
  getProfile,
  getUserPasswordHash,
  updateProfile,
  updateUserPassword,
  updateUserProfile,
} from "@/lib/repo";

const patchSchema = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty.").max(80).optional(),
    city: z.string().trim().max(80, "City name is too long.").optional(),
    currentPassword: z.string().max(200).optional(),
    newPassword: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(200)
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number.")
      .optional(),
  })
  .strict();

const deleteSchema = z.object({ password: z.string().min(1, "Enter your password to confirm.").max(200) });

export async function GET() {
  try {
    const user = await requireUser();
    const profile = getProfile(user.id);
    const status = await getAiStatus();
    return ok({
      user,
      city: profile.city,
      aiStatus: status,
      usage: aiUsageSummary(user.id),
      limits: { aiDailyLimit: aiDailyLimit() },
    });
  } catch (e) {
    return fail(e);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, patchSchema);
    if (body.name !== undefined) updateUserProfile(user.id, { name: body.name });
    if (body.city !== undefined) updateProfile(user.id, { city: body.city });
    let sessionsCleared = false;
    let newSession: { token: string; expiresAt: Date } | null = null;
    if (body.newPassword !== undefined) {
      const hash = getUserPasswordHash(user.id);
      if (!hash || !body.currentPassword || !verifyPassword(body.currentPassword, hash)) {
        throw new ApiError(400, "Current password is incorrect.", "bad_password");
      }
      updateUserPassword(user.id, hashPassword(body.newPassword));
      deleteAllSessions(user.id);
      newSession = createSession(user.id);
      sessionsCleared = true;
    }
    const res = ok({ ok: true, sessionsCleared });
    if (newSession) setSessionCookie(res, newSession.token, newSession.expiresAt, isSecureRequest(req));
    return res;
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const body = await readJson(req, deleteSchema);
    const hash = getUserPasswordHash(user.id);
    if (!hash || !verifyPassword(body.password, hash)) {
      throw new ApiError(400, "Password is incorrect.", "bad_password");
    }
    deleteUserAccount(user.id);
    try {
      const dir = path.join(uploadsDir(), user.id);
      const root = path.resolve(uploadsDir());
      if (path.resolve(dir).startsWith(root + path.sep) && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // files are unreachable once the account is gone; ignore cleanup failures
    }
    const res = ok({ ok: true });
    clearSessionCookie(res, isSecureRequest(req));
    return res;
  } catch (e) {
    return fail(e);
  }
}
