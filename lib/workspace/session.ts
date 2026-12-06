import { cookies } from "next/headers";

/**
 * The workspace session is the signed-in person's own Supabase access token,
 * in an httpOnly cookie. Every read and write goes to PostgREST with that
 * token, so the database decides, per person and role, what is allowed.
 */
export const SESSION_COOKIE = "qp_ws";

const base = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publicKey = () => (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;

export async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export function tokenSubject(token: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export class DbRefusal extends Error {}

export async function rest<T>(token: string, path: string, init?: { method?: string; body?: unknown; prefer?: string }): Promise<T> {
  const res = await fetch(`${base()}/rest/v1/${path}`, {
    method: init?.method ?? "GET",
    headers: {
      apikey: publicKey(),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try { message = JSON.parse(text).message ?? text; } catch { /* keep text */ }
    throw new DbRefusal(message || `HTTP ${res.status}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

export async function passwordSignIn(email: string, password: string): Promise<{ token: string; expiresIn: number }> {
  const res = await fetch(`${base()}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: publicKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.access_token !== "string") throw new DbRefusal("Sign-in failed. Check the email and password.");
  return { token: body.access_token, expiresIn: Number(body.expires_in) || 3600 };
}
