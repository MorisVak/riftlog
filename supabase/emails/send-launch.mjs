/**
 * Sends the one launch email to the waitlist, through Resend, one email per
 * person (nobody sees another address). Keys come from supabase/.env.
 *
 *   node supabase/emails/send-launch.mjs                  dry run, sends nothing
 *   node supabase/emails/send-launch.mjs --test <email>   one test email, to an
 *                                                         address on the waitlist
 *   node supabase/emails/send-launch.mjs --apply <count>  the whole list; <count>
 *                                                         must match its size
 *
 * Each address has a fixed idempotency key, so running --apply again within
 * 24 hours (say, after an error) doesn't email anyone twice.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// Resend may only send from auth.riftlog.net (the domain verified there).
// Nobody reads that address, so replies go to support@.
const FROM = "Riftlog <hello@auth.riftlog.net>";
const REPLY_TO = "support@riftlog.net";
const SUBJECT = "Riftlog is out now on iPhone";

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
const html = read("launch.html");
const text = read("launch.txt");

async function send({ email: to, android_token: token }, idempotencyKey) {
  const link = `https://www.riftlog.net/android#${token}`;
  const fill = (template) => template.replaceAll("{{ANDROID_LINK}}", link);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: SUBJECT, html: fill(html), text: fill(text) }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${body.name}: ${body.message}`);
  return body.id;
}

async function waitlist() {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/waitlist?select=email,android_token&order=created_at`, {
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}` },
  });
  if (!response.ok) throw new Error(`Waitlist: ${response.status} ${await response.text()}`);
  return response.json();
}

const [mode, value] = process.argv.slice(2);
const people = await waitlist();
if (people.some((person) => !person.android_token)) throw new Error("Someone has no Android link");
if (mode === "--test") {
  const person = people.find((row) => row.email === value);
  if (!person) throw new Error("--test needs an address that's on the waitlist");
  console.log(`Test sent to ${value}: ${await send(person, `launch-test-${Date.now()}`)}`);
} else {
  console.log(`From ${FROM}, subject "${SUBJECT}", ${people.length} people`);
  if (mode !== "--apply") {
    console.log("Dry run, nothing sent.");
  } else if (Number(value) !== people.length) {
    throw new Error(`The list has ${people.length} people, not ${value}. Nothing sent.`);
  } else {
    for (const [index, person] of people.entries()) {
      const hash = createHash("sha256").update(person.email).digest("hex").slice(0, 24);
      await send(person, `launch-2026-12-${hash}`);
      console.log(`${index + 1}/${people.length} sent`);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}
