/**
 * Invites people who signed up on riftlog.net/android-test, through Resend, one
 * email per person. Keys come from supabase/.env.
 *
 *   node supabase/emails/send-tester-invites.mjs                 who is waiting for
 *                                                                an invitation;
 *                                                                sends nothing
 *   node supabase/emails/send-tester-invites.mjs --test <email>  one test email, to
 *                                                                an address that
 *                                                                signed up
 *   node supabase/emails/send-tester-invites.mjs --apply <count> invites everyone
 *                                                                waiting; <count>
 *                                                                must match
 *
 * Add the addresses to the tester list in the Play Console FIRST: the link only
 * works for people on it. A sent invitation stamps `invited_at`, so running it
 * again only reaches new people.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const FROM = "Riftlog <hello@auth.riftlog.net>";
const REPLY_TO = "support@riftlog.net";
const SUBJECT = "You're in: test Riftlog on Android";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const env = Object.fromEntries(
  read("../.env")
    .split("\n")
    .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);
for (const name of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "RESEND_API_KEY"]) {
  if (!env[name]) throw new Error(`${name} is missing in supabase/.env`);
}
const html = read("tester-invite.html");
const text = read("tester-invite.txt");
const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

async function send(to, idempotencyKey) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      reply_to: REPLY_TO,
      subject: SUBJECT,
      html: html.replaceAll("{{EMAIL}}", () => escapeHtml(to)),
      text: text.replaceAll("{{EMAIL}}", () => to),
    }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${body.name}: ${body.message}`);
  return body.id;
}

async function table(query, options = {}) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/android_testers?${query}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) throw new Error(`Testers: ${response.status} ${await response.text()}`);
  return response;
}

const [mode, value] = process.argv.slice(2);
const testers = await (await table("select=email,invited_at&order=created_at")).json();
const waiting = testers.filter((tester) => !tester.invited_at);

if (mode === "--test") {
  if (!testers.some((tester) => tester.email === value)) {
    throw new Error("--test needs an address that signed up");
  }
  console.log(`Test sent to ${value}: ${await send(value, `tester-test-${Date.now()}`)}`);
} else {
  console.log(`${testers.length} signed up, ${waiting.length} waiting for an invitation`);
  if (mode !== "--apply") {
    if (waiting.length > 0) {
      console.log(`\nFor the tester list in the Play Console:\n${waiting.map((tester) => tester.email).join(", ")}\n`);
    }
    console.log("Nothing sent.");
  } else if (Number(value) !== waiting.length) {
    throw new Error(`${waiting.length} people are waiting, not ${value}. Nothing sent.`);
  } else {
    for (const [index, { email }] of waiting.entries()) {
      const hash = createHash("sha256").update(email).digest("hex").slice(0, 24);
      await send(email, `tester-invite-${hash}`);
      await table(`email=eq.${encodeURIComponent(email)}`, {
        method: "PATCH",
        body: JSON.stringify({ invited_at: new Date().toISOString() }),
      });
      console.log(`${index + 1}/${waiting.length} sent`);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}
