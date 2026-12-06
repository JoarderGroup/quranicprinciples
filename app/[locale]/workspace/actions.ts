"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { workspaceEnabled } from "@/lib/workspace/gate";
import { DbRefusal, passwordSignIn, rest, SESSION_COOKIE, sessionToken, tokenSubject } from "@/lib/workspace/session";

/*
 * Every action runs as the signed-in person. The workspace does not decide
 * whether an action is allowed: the database does (RLS and triggers), and a
 * refusal is shown with the database's own reason. There is no publish
 * action: publication needs Ed25519 signatures made offline by the key
 * holders, which the build verifies.
 */

function back(locale: string, params: Record<string, string | undefined>): never {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
  redirect(`/${locale}/workspace${q.size ? `?${q}` : ""}`);
}

async function signedIn() {
  if (!workspaceEnabled()) notFound();
  const token = await sessionToken();
  const uid = token ? tokenSubject(token) : null;
  if (!token || !uid) return null;
  return { token, uid };
}

const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const localeOf = (f: FormData) => (["en", "ar", "bn"].includes(field(f, "locale")) ? field(f, "locale") : "en");

async function attempt(locale: string, rev: string | undefined, done: string, run: () => Promise<unknown>): Promise<never> {
  try {
    await run();
  } catch (e) {
    if (e instanceof DbRefusal) back(locale, { rev, err: `Refused by the database: ${e.message}` });
    throw e;
  }
  back(locale, { rev, msg: done });
}

export async function signIn(form: FormData) {
  if (!workspaceEnabled()) notFound();
  const locale = localeOf(form);
  try {
    const { token, expiresIn } = await passwordSignIn(field(form, "email"), String(form.get("password") ?? ""));
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true, sameSite: "strict", secure: false, path: "/", maxAge: Math.min(expiresIn, 3600),
    });
  } catch (e) {
    back(locale, { err: e instanceof DbRefusal ? e.message : "Sign-in failed." });
  }
  back(locale, {});
}

export async function signOut(form: FormData) {
  if (!workspaceEnabled()) notFound();
  (await cookies()).delete(SESSION_COOKIE);
  back(localeOf(form), { msg: "Signed out." });
}

/** An editorial or religious decision, bound to the exact revision hash shown. */
export async function recordDecision(form: FormData) {
  const s = await signedIn();
  const locale = localeOf(form);
  const rev = field(form, "revision_id");
  if (!s) back(locale, { err: "Sign in first." });
  const [event, role] = field(form, "decision").split("|");
  await attempt(locale, rev, "Decision recorded against this exact revision.", () =>
    rest(s.token, "ed_review_event", {
      method: "POST",
      prefer: "return=minimal",
      body: { revision_id: rev, revision_sha256: field(form, "sha256"), event, acting_role: role, actor_id: s.uid, note: field(form, "note") || null },
    }));
}

export async function requestCorrection(form: FormData) {
  const s = await signedIn();
  const locale = localeOf(form);
  const rev = field(form, "revision_id");
  if (!s) back(locale, { err: "Sign in first." });
  const body = field(form, "body");
  if (!body) back(locale, { rev, err: "Write what needs correcting." });
  await attempt(locale, rev, "Correction requested.", () =>
    rest(s.token, "ed_correction", { method: "POST", prefer: "return=minimal", body: { revision_id: rev, requested_by: s.uid, body } }));
}

export async function reviewRelation(form: FormData) {
  const s = await signedIn();
  const locale = localeOf(form);
  const rev = field(form, "rev") || undefined;
  if (!s) back(locale, { err: "Sign in first." });
  await attempt(locale, rev, "Review recorded against the record's current hash.", () =>
    rest(s.token, "rpc/review_knowledge", {
      method: "POST",
      body: {
        p_table: field(form, "table"),
        p_key: field(form, "key"),
        p_expected_hash: field(form, "hash"),
        p_decision: field(form, "decision"),
        p_note: field(form, "note") || null,
      },
    }));
}
