/**
 * Riftlog's totals, read from the live database: `pnpm stats`.
 *
 * Read only, and totals only: no names, no emails, and never anything per
 * deck, legend or card across users (Riot's policy). Guests don't show up,
 * nothing of theirs is saved. Keys come from supabase/.env.
 */
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL(".env", import.meta.url), "utf8")
    .split("\n")
    .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);
for (const name of ["SUPABASE_URL", "SUPABASE_SECRET_KEY"]) {
  if (!env[name]) throw new Error(`${name} is missing in supabase/.env`);
}

// The API returns at most 1000 rows at a time.
const PAGE = 1000;

async function rows(table, columns, order = "id") {
  const all = [];
  for (;;) {
    const response = await fetch(
      `${env.SUPABASE_URL}/rest/v1/${table}?select=${columns}&order=${order}&limit=${PAGE}&offset=${all.length}`,
      { headers: { apikey: env.SUPABASE_SECRET_KEY } },
    );
    if (!response.ok)
      throw new Error(`${table}: ${response.status} ${await response.text()}`);
    const page = await response.json();
    all.push(...page);
    if (page.length < PAGE) return all;
  }
}

const [profiles, decks, matches, waitlist] = await Promise.all([
  rows("profiles", "created_at"),
  rows("decks", "created_at,import_source,owner_id"),
  rows("matches", "created_at,user_id"),
  rows("waitlist", "android_requested_at", "created_at"),
]);

// Whole days in this computer's time zone; "7 days" includes today.
const daysAgo = (days) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date;
};
const PERIODS = [daysAgo(0), daysAgo(6), daysAgo(29), new Date(0)];
const periods = (count) =>
  PERIODS.map((start) => count((row) => new Date(row.created_at) >= start));
const added = (list) => periods((since) => list.filter(since).length);
const people = (list, key) =>
  periods((since) => new Set(list.filter(since).map((row) => row[key])).size);
const from = (source) =>
  added(decks.filter((deck) => deck.import_source === source));

const print = (label, values) =>
  console.log(
    label.padEnd(26) +
      values.map((value) => String(value).padStart(9)).join(""),
  );

console.log(
  `\nRiftlog, ${new Date().toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}\n`,
);
print("", ["today", "7 days", "30 days", "total"]);
print("New accounts", added(profiles));
print("Decks added", added(decks));
print("  pasted as a list", from("text"));
print("  from a deck code", from("piltover_code"));
print("  made by hand", from("manual"));
print("  by how many people", people(decks, "owner_id"));
print("Matches saved", added(matches));
print("  by how many people", people(matches, "user_id"));
console.log(
  `\nAndroid email requested: ${waitlist.filter((row) => row.android_requested_at).length} of ${waitlist.length} on the waitlist\n`,
);
