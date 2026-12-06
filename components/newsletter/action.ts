"use server";

import { subscribe, type SubscribeResult } from "@/lib/newsletter";

export async function subscribeAction(
  _prev: SubscribeResult | null,
  form: FormData,
): Promise<SubscribeResult> {
  return subscribe({
    email: form.get("email"),
    frequency: form.get("frequency"),
    locale: String(form.get("locale") ?? "en"),
  });
}
