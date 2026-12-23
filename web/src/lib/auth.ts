import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { newId, nowIso, get, run } from "./db";
import type { User } from "./types";

export const SESSION_COOKIE = "fitly_session";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function createSession(userId: string): { token: string; expiresAt: Date } {
  const { token, tokenHash } = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  run(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    tokenHash,
    userId,
    expiresAt.toISOString(),
    nowIso(),
  );
  return { token, expiresAt };
}

export function deleteSession(token: string): void {
  run("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
}

export function deleteAllSessions(userId: string): void {
  run("DELETE FROM sessions WHERE user_id = ?", userId);
}

export function setSessionCookie(response: Response, token: string, expiresAt: Date, secure: boolean): void {
  const cookie = `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure ? "; Secure" : ""}`;
  response.headers.append("Set-Cookie", cookie);
}

export function clearSessionCookie(response: Response, secure: boolean): void {
  const cookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
  response.headers.append("Set-Cookie", cookie);
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = get<{ id: string; email: string; name: string; created_at: string; expires_at: string }>(
    `SELECT u.id, u.email, u.name, u.created_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    hashToken(token),
  );
  if (!row) return null;
  if (row.expires_at < nowIso()) {
    run("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, created_at: row.created_at };
}

export function findUserByEmail(email: string): { id: string; email: string; name: string; password_hash: string; created_at: string } | undefined {
  return get(
    "SELECT id, email, name, password_hash, created_at FROM users WHERE lower(email) = lower(?)",
    email.trim(),
  );
}

export function createUser(email: string, password: string, name: string): User {
  const id = newId();
  const created = nowIso();
  run(
    "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    id,
    email.trim().toLowerCase(),
    name.trim(),
    hashPassword(password),
    created,
  );
  run("INSERT INTO profiles (user_id, updated_at) VALUES (?, ?)", id, created);
  run("DELETE FROM weather_cache WHERE location_key = ?", id);
  return { id, email: email.trim().toLowerCase(), name: name.trim(), created_at: created };
}

export function isSecureRequest(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return new URL(req.url).protocol === "https:";
}
