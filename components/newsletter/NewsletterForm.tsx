"use client";

import { useActionState } from "react";
import { subscribeAction } from "./action";

export interface NewsletterLabels {
  email: string;
  frequency: string;
  weekly: string;
  weeklyHint: string;
  daily: string;
  dailyHint: string;
  submit: string;
  sending: string;
  success: string;
  invalid: string;
  notConnected: string;
  failed: string;
}

export default function NewsletterForm({ locale, labels }: { locale: string; labels: NewsletterLabels }) {
  const [state, action, pending] = useActionState(subscribeAction, null);
  const message =
    state?.status === "ok" ? labels.success
    : state?.status === "invalid" ? labels.invalid
    : state?.status === "not_connected" ? labels.notConnected
    : state?.status === "failed" ? labels.failed
    : null;
  const tone =
    state?.status === "ok" ? "ok" : state?.status === "not_connected" ? "note" : state ? "error" : undefined;

  return (
    <form action={action} className="qp-newsletter" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <label className="qp-field">
        <span className="qp-field-label">{labels.email}</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          aria-invalid={state?.status === "invalid" || undefined}
          aria-describedby="nl-status"
          className="qp-input"
        />
      </label>
      <fieldset className="qp-freq">
        <legend className="qp-field-label">{labels.frequency}</legend>
        <label className="qp-choice">
          <input type="radio" name="frequency" value="weekly" defaultChecked />
          <span>
            <strong>{labels.weekly}</strong>
            <small>{labels.weeklyHint}</small>
          </span>
        </label>
        <label className="qp-choice">
          <input type="radio" name="frequency" value="daily" />
          <span>
            <strong>{labels.daily}</strong>
            <small>{labels.dailyHint}</small>
          </span>
        </label>
      </fieldset>
      <button type="submit" className="qp-cta" disabled={pending}>
        {pending ? labels.sending : labels.submit}
      </button>
      <p id="nl-status" role="status" aria-live="polite" data-tone={tone} className="qp-form-status">
        {message}
      </p>
    </form>
  );
}
