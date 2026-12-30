"use server";

import { updateTag } from "next/cache";
import { LEGAL_UPDATED } from "@/lib/legal";
import { callStatusRpc } from "@/lib/rpc";

export type TesterState = {
  status: "idle" | "ok" | "invalid_email" | "rate_limited" | "error";
};

/** Puts an address on the list for the closed Android test (`join_android_test`). */
export async function joinAndroidTest(
  _prev: TesterState,
  formData: FormData,
): Promise<TesterState> {
  // Honeypot: a field people never see. Bots fill it; pretend it worked.
  if (String(formData.get("company") ?? "") !== "") return { status: "ok" };

  const email = String(formData.get("email") ?? "").trim();
  if (email.length < 3 || email.length > 254 || !email.includes("@")) {
    return { status: "invalid_email" };
  }
  const status = await callStatusRpc(
    "join_android_test",
    { p_email: email, p_privacy_version: LEGAL_UPDATED },
    ["ok", "invalid_email", "rate_limited"],
  );
  if (status === "ok") updateTag("android-testers");
  return { status };
}
