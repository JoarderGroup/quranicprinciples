/**
 * Newsletter sign-up: the website's ONLY path to the mailing service.
 *
 * QP keeps no subscriber list of its own. The agreed mail infrastructure
 * (Cowork's qp-mail / Mailflare setup) owns subscribers, confirmation
 * (double opt-in) and sending. This adapter forwards one request to it.
 *
 * Until QP_MAIL_SUBSCRIBE_URL is set on the server, nothing is sent or
 * stored and the form says so. No campaign is ever triggered from here.
 */

export type Frequency = "weekly" | "daily";
export type SubscribeResult =
  | { status: "ok" }
  | { status: "invalid" }
  | { status: "not_connected" }
  | { status: "failed" };

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export function parseFrequency(value: unknown): Frequency {
  return value === "daily" ? "daily" : "weekly"; // weekly is the default
}

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && EMAIL.test(value.trim());
}

export async function subscribe(
  input: { email: unknown; frequency: unknown; locale: string },
  env: Record<string, string | undefined> = process.env,
): Promise<SubscribeResult> {
  if (!isEmail(input.email)) return { status: "invalid" };
  const url = env.QP_MAIL_SUBSCRIBE_URL;
  if (!url) return { status: "not_connected" };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.QP_MAIL_SUBSCRIBE_TOKEN ? { authorization: `Bearer ${env.QP_MAIL_SUBSCRIBE_TOKEN}` } : {}),
      },
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        frequency: parseFrequency(input.frequency),
        locale: input.locale,
        source: "quranicprinciples.com",
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    return res.ok ? { status: "ok" } : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
