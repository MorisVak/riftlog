"use server";

import { callStatusRpc } from "@/lib/rpc";

export type AndroidState = { status: "idle" | "ok" | "not_found" | "error" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Keeps a waitlist address for the Android email (`request_android_email`). */
export async function requestAndroidEmail(token: string): Promise<AndroidState> {
  if (!UUID.test(token)) return { status: "not_found" };
  const status = await callStatusRpc("request_android_email", { p_token: token }, [
    "ok",
    "not_found",
  ]);
  return { status };
}
