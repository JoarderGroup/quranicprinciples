/**
 * The /lab prototype routes are for founder review, not for the public.
 * They are off on Vercel production unless QP_LAB_PUBLIC=1 is set there,
 * and on everywhere else (local dev, `next start`, previews). Decided at
 * build time, because the lab pages are statically generated.
 */
export function labEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV !== "production") return true;
  return env.QP_LAB_PUBLIC === "1";
}
