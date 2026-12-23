import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getCurrentUser } from "./auth";
import type { User } from "./types";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      { error: first ? `${first.path.join(".") || "Input"}: ${first.message}` : "Invalid input.", code: "validation" },
      { status: 400 },
    );
  }
  console.error("[api] unhandled error:", error instanceof Error ? error.message : "unknown");
  return NextResponse.json({ error: "Something went wrong on our side. Please try again.", code: "server" }, { status: 500 });
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in to continue.", "unauthorized");
  return user;
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.", "bad_json");
  }
  return schema.parse(raw);
}

function addHostCandidates(set: Set<string>, value: string | null): void {
  if (!value) return;
  for (const part of value.split(",")) {
    const host = part.trim().toLowerCase();
    if (host) set.add(host);
  }
}

function addUrlHostCandidates(set: Set<string>, value: string | null | undefined): void {
  if (!value) return;
  try {
    set.add(new URL(value).host.toLowerCase());
  } catch {
    // ignore malformed configuration values
  }
}

/**
 * Rejects cross-site state-changing requests. The browser-set Origin must match a host
 * this server is known to answer on: Host, X-Forwarded-Host (reverse proxies / preview
 * tunnels), or an explicitly configured public app origin.
 */
export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) return;
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    throw new ApiError(403, "Request origin is not allowed.", "bad_origin");
  }
  const allowed = new Set<string>();
  addHostCandidates(allowed, req.headers.get("host"));
  addHostCandidates(allowed, req.headers.get("x-forwarded-host"));
  addUrlHostCandidates(allowed, process.env.APP_ORIGIN);
  addUrlHostCandidates(allowed, process.env.NEXT_PUBLIC_APP_URL);
  if (!allowed.has(originHost)) {
    console.warn("[origin] rejected request from origin host:", originHost);
    throw new ApiError(403, "Request origin is not allowed.", "bad_origin");
  }
}
