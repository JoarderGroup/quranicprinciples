/**
 * QP-0202 §8: the editorial workspace prototype. It is off unless
 * QP_WORKSPACE=on, never on Vercel production, and only against a database
 * on this machine (the local Supabase stack). Everything it does is done as
 * the signed-in person, through the database's own row-level security: the
 * workspace holds no privileged key and has no approval logic of its own.
 */
export function workspaceEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.QP_WORKSPACE !== "on") return false;
  if (env.VERCEL_ENV === "production" || env.VERCEL === "1") return false;
  return isLocalUrl(env.NEXT_PUBLIC_SUPABASE_URL);
}

export function isLocalUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const { hostname } = new URL(url);
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "[::1]" || hostname.endsWith(".localhost");
  } catch {
    return false;
  }
}
