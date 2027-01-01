// Renders the App Store and Google Play screenshots: each slide is a
// headline over the painting's sky with the app on a phone, laid out as an
// HTML page and captured by headless Chrome at the stores' exact sizes.
//
//   pnpm --filter @riftlog/web store-screenshots
//
// Reads the raw iPhone captures in apps/web/screenshots-raw/ (taken in demo
// mode, 1290×2796; see apps/web/CLAUDE.md, "Taking the shots") and writes
//   apps/web/store-screenshots/ios-medium/NN-name.png  1206×2622 (6.1"/6.3", required)
//   apps/web/store-screenshots/ios/NN-name.png       1290×2796 (6.9", optional)
//   apps/web/store-screenshots/android/NN-name.png   1080×1920 (Play: ≤ 2:1)
//   apps/web/store-screenshots/android/feature-graphic.png   1024×500
//   apps/web/store-screenshots/ios-creative/header.png, search.jpg  App Store "Header and Search Results"
//   apps/web/src/app/opengraph-image.jpg   1200×630, link preview
//   apps/web/store-screenshots/social/launch-post.jpg   1920×1080, launch post
//   apps/web/store-screenshots/social/{thanks-post,android-testers,sneak-deckbuilder,sneak-sideboard,feedback}.jpg   1920×1080, X
//   apps/web/store-screenshots/social/x-banner.jpg   1500×500, X profile header
//   apps/web/store-screenshots/social/{instagram,instagram-android}/N-name.jpg   1080×1350, Instagram
// as opaque PNGs (the stores reject transparency).

import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);
const WEB = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RAW = path.join(WEB, "screenshots-raw");
const OUT = path.join(WEB, "store-screenshots");
const OG_IMAGE = path.join(WEB, "src/app/opengraph-image.jpg");
const CHROME =
  process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const url = (p) => pathToFileURL(p).href;
const FONT_MEDIUM = url(path.join(WEB, "assets/fonts/SpaceGrotesk_500Medium.ttf"));
const FONT_BOLD = url(path.join(WEB, "assets/fonts/SpaceGrotesk_700Bold.ttf"));
const SKY = url(path.join(WEB, "assets/sky.webp"));
const PAINTING = url(path.join(WEB, "assets/brand/hero-background.jpg"));
const PAINTING_WIDE = url(path.join(WEB, "assets/brand/hero-wide.jpg"));
const ICON = url(path.join(WEB, "src/app/icon.png"));
const WORDMARK = url(path.join(WEB, "assets/wordmark.png"));
const shot = (name) => url(path.join(RAW, `${name}.png`));

/**
 * The slides, in store order. `title` lines are separate entries; a part in
 * *stars* is set in the accent. Copy stays short and plain (owner's style)
 * and only claims what the app does. `callout` lifts a part of the screen
 * (`crop`, in the raw capture's px) out, enlarged over the phone, its top at
 * `top` × the image height. `painting` puts the hero painting behind. `cards`
 * are shared-match pictures (4:5): `w` and `y` over the image height, `x`
 * from its middle over the width. `stores` limits a slide to some formats:
 * Google Play takes at most 8, and none may talk about the price.
 */
const SLIDES = [
  {
    name: "keep-score",
    brand: true,
    painting: true,
    title: ["Keep score", "*at the table*"],
    sub: "One phone between you. Tap to score.",
    phones: [{ src: "board-simple" }],
  },
  {
    name: "home",
    title: ["Your games,", "*at a glance*"],
    sub: "Your last ten results, matches and decks.",
    phones: [{ src: "home-v2" }],
    callout: { src: "home-v2", crop: { x: 45, y: 940, w: 1200, h: 205 }, top: 0.6 },
  },
  {
    name: "deckbuilder",
    stores: ["android"],
    title: ["Build decks", "*on your phone*"],
    sub: "Search every card. Only what fits your legend.",
    phones: [{ src: "builder" }],
  },
  {
    name: "sideboard-guide",
    stores: ["android"],
    title: ["Know what", "*to swap*"],
    sub: "Your own sideboard plan for every legend.",
    phones: [{ src: "guide" }],
  },
  {
    name: "match-detail",
    title: ["See how every", "*game played out*"],
    sub: "A point-by-point graph for every game.",
    phones: [{ src: "match-detail" }],
    callout: { src: "match-detail", crop: { x: 42, y: 1580, w: 1200, h: 575 }, top: 0.58 },
  },
  {
    name: "share",
    title: ["Share it with", "*your friends*"],
    sub: "Turn any match into a picture.",
    phones: [],
    // The pictures exactly as the app exports them, fanned out.
    cards: [
      { src: "share-spotlight", x: -0.2, y: 0.3, w: 0.27, rotate: -7 },
      { src: "share-race", x: 0.2, y: 0.325, w: 0.27, rotate: 7 },
      { src: "share-faceoff", x: 0, y: 0.54, w: 0.335, rotate: 0 },
    ],
  },
  {
    name: "history",
    title: ["Every match,", "*kept*"],
    sub: "Search by opponent, deck or legend.",
    phones: [{ src: "history" }],
    callout: { src: "history", crop: { x: 45, y: 532, w: 1200, h: 202 }, top: 0.6 },
  },
  {
    name: "decks",
    title: ["Your decks,", "*ready to play*"],
    sub: "Paste a list or a deck code.",
    phones: [
      { src: "deck-gallery", x: -0.17, rotate: -7, scale: 0.86, y: 0.03 },
      { src: "card-sheet", x: 0.19, rotate: 6, scale: 0.86, y: 0.06 },
    ],
  },
  {
    name: "best-of-three",
    stores: ["ios", "ios-medium"],
    title: ["Best of one", "*or best of three*"],
    sub: "Riftlog follows the series between games.",
    phones: [{ src: "between-games" }],
  },
  {
    name: "free",
    stores: ["ios", "ios-medium"],
    title: ["Free, fan-made,", "*no ads*"],
    sub: "Made by a player, for players.",
    phones: [{ src: "board-simple-landscape", rotate: -90, scale: 0.58, y: -0.05 }],
    chips: ["Try it as a guest", "Works offline", "Sideways too"],
  },
  {
    // The app's own intro page, so it's a real screen; nothing dated or promised.
    name: "more-to-come",
    stores: ["ios", "ios-medium"],
    title: ["More is", "*on the way*"],
    sub: "New features are in the works.",
    phones: [{ src: "more-to-come" }],
  },
];

/** Layout per store. All sizes in px of the final image. */
const FORMATS = {
  // The 6.9" layout at 0.935: App Store Connect requires this size.
  "ios-medium": {
    width: 1206,
    height: 2622,
    brandTop: 131,
    titleTop: 234,
    brandTitleTop: 411,
    title: 116,
    sub: 47,
    phoneTop: 804,
    brandPhoneTop: 944,
    phoneWidth: 935,
  },
  ios: {
    width: 1290,
    height: 2796,
    brandTop: 140,
    titleTop: 250,
    brandTitleTop: 440,
    title: 124,
    sub: 50,
    phoneTop: 860,
    brandPhoneTop: 1010,
    phoneWidth: 1000,
  },
  android: {
    width: 1080,
    height: 1920,
    brandTop: 70,
    titleTop: 130,
    brandTitleTop: 260,
    title: 92,
    sub: 38,
    phoneTop: 560,
    brandPhoneTop: 650,
    phoneWidth: 720,
  },
};

function titleHtml(lines) {
  return lines
    .map((line) => line.replace(/\*(.+?)\*/g, "<em>$1</em>"))
    .join("<br>");
}

function phoneHtml(phone, f, top, count) {
  const width = f.phoneWidth * (phone.scale ?? 1);
  const bezel = width * 0.026;
  const radius = width * 0.15;
  const left = f.width / 2 + (phone.x ?? 0) * f.width - width / 2;
  const y = top + (phone.y ?? 0) * f.height;
  return `<div class="phone" style="left:${left}px;top:${y}px;width:${width}px;padding:${bezel}px;border-radius:${radius}px;transform:rotate(${phone.rotate ?? 0}deg);z-index:${count}">
    <img src="${shot(phone.src)}" style="border-radius:${radius - bezel}px">
  </div>`;
}

function cardHtml(c, f, i) {
  const width = c.w * f.height;
  return `<img class="card" src="${shot(c.src)}" style="left:${f.width / 2 + c.x * f.width - width / 2}px;top:${c.y * f.height}px;width:${width}px;border-radius:${width * 0.055}px;transform:rotate(${c.rotate}deg);z-index:${i + 1}">`;
}

function calloutHtml(c, f) {
  const width = f.width * (c.width ?? 0.9);
  const k = width / c.crop.w;
  const radius = 34 * k;
  return `<div class="callout" style="left:${(f.width - width) / 2}px;top:${c.top * f.height}px;width:${width}px;height:${c.crop.h * k}px;border-radius:${radius}px;background-image:url('${shot(c.src)}');background-size:${1290 * k}px auto;background-position:-${c.crop.x * k}px -${c.crop.y * k}px"></div>`;
}

function slideHtml(slide, f) {
  const titleTop = slide.brand ? f.brandTitleTop : f.titleTop;
  const phoneTop = slide.brand ? f.brandPhoneTop : f.phoneTop;
  const brand = slide.brand
    ? `<div class="brand" style="top:${f.brandTop}px">
         <img class="icon" src="${ICON}" style="height:${f.title * 1.45}px">
         <img src="${WORDMARK}" style="height:${f.title * 0.78}px">
       </div>`
    : "";
  return `<!DOCTYPE html><html><head><style>
  @font-face { font-family: SG; font-weight: 500; src: url("${FONT_MEDIUM}"); }
  @font-face { font-family: SG; font-weight: 700; src: url("${FONT_BOLD}"); }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; }
  body { position: relative; background: #0d1b2a; font-family: SG, sans-serif; }
  /* The painting's sky across the top, settling into the app's navy. */
  .sky { position: absolute; inset: 0 0 auto 0; height: 60%;
    background: url("${SKY}") center / cover; opacity: 0.5;
    mask-image: linear-gradient(to bottom, black 20%, rgb(0 0 0 / 0.45) 60%, transparent); }
  /* The owner's painting behind the first slide, the dragon in view. */
  .painting { position: absolute; inset: 0 0 auto 0; height: 72%;
    background: url("${PAINTING}") 18% 30% / auto 100%; opacity: 0.6;
    mask-image: linear-gradient(to bottom, black 35%, rgb(0 0 0 / 0.5) 70%, transparent); }
  /* Darker behind the headline, so it reads over the bright sky. */
  .shade { position: absolute; left: 50%; top: ${titleTop + f.title * 1.1}px;
    width: ${f.width * 1.25}px; height: ${f.title * 4.4}px; transform: translate(-50%, -50%);
    background: radial-gradient(closest-side, rgb(13 27 42 / ${slide.painting ? 0.9 : 0.78}), rgb(13 27 42 / ${slide.painting ? 0.55 : 0.35}) 70%, transparent); }
  .callout { position: absolute; z-index: 10; background-repeat: no-repeat;
    box-shadow: 0 0 0 ${f.width * 0.003}px rgb(166 173 230 / 0.55),
      0 ${f.width * 0.03}px ${f.width * 0.08}px rgb(0 0 0 / 0.65),
      0 0 ${f.width * 0.08}px rgb(139 147 217 / 0.35); }
  .card { position: absolute; aspect-ratio: 4 / 5;
    box-shadow: 0 0 0 ${f.width * 0.0025}px rgb(166 173 230 / 0.4),
      0 ${f.width * 0.03}px ${f.width * 0.09}px rgb(0 0 0 / 0.65),
      0 0 ${f.width * 0.08}px rgb(139 147 217 / 0.25); }
  /* A periwinkle glow behind the phone, as on the website. */
  .glow { position: absolute; left: 50%; top: ${phoneTop + f.phoneWidth * 0.9}px;
    width: ${f.width * 1.3}px; height: ${f.phoneWidth * 1.6}px; transform: translate(-50%, -50%);
    background: radial-gradient(closest-side, rgb(139 147 217 / 0.32), transparent); }
  .brand { position: absolute; left: 0; right: 0; display: flex; justify-content: center;
    align-items: center; gap: ${f.title * 0.3}px; }
  .brand .icon { border-radius: 22%; box-shadow: 0 10px 30px rgb(0 0 0 / 0.35); }
  .copy { position: absolute; left: 7%; right: 7%; top: ${titleTop}px; text-align: center; }
  h1 { margin: 0; font-weight: 700; font-size: ${f.title}px; line-height: 1.04;
    letter-spacing: -0.025em; color: #e4e5f2;
    text-shadow: 0 2px 30px rgb(13 27 42 / 0.55); }
  h1 em { font-style: normal; color: #a6ade6; }
  p { margin: ${f.sub * 0.75}px auto 0; max-width: 92%; font-weight: 500; font-size: ${f.sub}px;
    line-height: 1.3; color: rgb(228 229 242 / 0.8); text-shadow: 0 1px 20px rgb(13 27 42 / 0.6); }
  .phone { position: absolute; background: #05070c;
    box-shadow: 0 0 0 ${f.width * 0.0025}px rgb(166 173 230 / 0.35),
      0 ${f.width * 0.04}px ${f.width * 0.1}px rgb(0 0 0 / 0.55),
      0 0 ${f.width * 0.12}px rgb(139 147 217 / 0.22); }
  .phone img { display: block; width: 100%; aspect-ratio: 1290 / 2796; }
  .chips { position: absolute; left: 6%; right: 6%; display: flex; flex-wrap: wrap;
    justify-content: center; gap: ${f.sub * 0.5}px; }
  .chips span { padding: ${f.sub * 0.45}px ${f.sub * 0.8}px; border-radius: 999px; font-weight: 500;
    font-size: ${f.sub * 0.9}px; color: #e4e5f2; background: rgb(24 34 58 / 0.85);
    border: ${f.width * 0.002}px solid rgb(166 173 230 / 0.45); }
  /* Under a callout the phone steps back, so the lifted part leads. */
  .under-callout .phone img { filter: brightness(0.55) saturate(0.8); }
</style></head><body>
  ${slide.painting ? '<div class="painting"></div>' : '<div class="sky"></div>'}
  <div class="shade"></div>
  <div class="glow"></div>
  ${brand}
  <div class="copy"><h1>${titleHtml(slide.title)}</h1><p>${slide.sub}</p></div>
  <div class="${slide.callout && slide.callout.dim !== false ? "under-callout" : ""}">${slide.phones.map((p, i) => phoneHtml(p, f, phoneTop, i + 1)).join("\n")}</div>
  ${(slide.cards ?? []).map((c, i) => cardHtml(c, f, i)).join("\n")}
  ${slide.callout ? calloutHtml(slide.callout, f) : ""}
  ${slide.chips ? `<div class="chips" style="top:${f.height * 0.64}px">${slide.chips.map((c) => `<span>${c}</span>`).join("")}</div>` : ""}
</body></html>`;
}

/**
 * Google Play's feature graphic (1024×500): the painting, the icon and
 * lettering with one line on the left, the sideways board on the right.
 * Play may lay its own UI over the edges, so everything keeps clear of them.
 */
const FEATURE = { width: 1024, height: 500 };

function featureHtml() {
  const f = FEATURE;
  const phoneW = 218;
  const bezel = phoneW * 0.026;
  const radius = phoneW * 0.15;
  return `<!DOCTYPE html><html><head><style>
  @font-face { font-family: SG; font-weight: 500; src: url("${FONT_MEDIUM}"); }
  @font-face { font-family: SG; font-weight: 700; src: url("${FONT_BOLD}"); }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; }
  body { position: relative; background: #0d1b2a; font-family: SG, sans-serif; }
  .painting { position: absolute; inset: 0; background: url("${PAINTING}") 30% 35% / cover;
    opacity: 0.75; }
  /* Darker on the left, under the words; the painting shows on the right. */
  .shade { position: absolute; inset: 0;
    background: linear-gradient(to right, rgb(13 27 42 / 0.88) 0%, rgb(13 27 42 / 0.7) 40%,
      rgb(13 27 42 / 0.25) 75%, rgb(13 27 42 / 0.35) 100%); }
  .copy { position: absolute; left: 64px; top: 50%; transform: translateY(-50%); width: 430px; }
  .brand { display: flex; align-items: center; gap: 22px; }
  .brand .icon { height: 112px; border-radius: 22%; box-shadow: 0 10px 30px rgb(0 0 0 / 0.45); }
  .brand .word { height: 58px; }
  h1 { margin: 26px 0 0; font-weight: 700; font-size: 42px; line-height: 1.08;
    letter-spacing: -0.02em; color: #e4e5f2; text-shadow: 0 2px 24px rgb(13 27 42 / 0.7); }
  h1 em { font-style: normal; color: #a6ade6; }
  .phone { position: absolute; left: ${f.width - 290 - phoneW / 2}px; top: ${f.height / 2 - (phoneW * 2796) / 1290 / 2 - bezel}px;
    width: ${phoneW}px; padding: ${bezel}px; border-radius: ${radius}px; background: #05070c;
    transform: rotate(-90deg);
    box-shadow: 0 0 0 1.5px rgb(166 173 230 / 0.4), 0 24px 60px rgb(0 0 0 / 0.6),
      0 0 80px rgb(139 147 217 / 0.3); }
  .phone img { display: block; width: 100%; aspect-ratio: 1290 / 2796; border-radius: ${radius - bezel}px; }
</style></head><body>
  <div class="painting"></div>
  <div class="shade"></div>
  <div class="copy">
    <div class="brand"><img class="icon" src="${ICON}"><img class="word" src="${WORDMARK}"></div>
    <h1>Keep score.<br>Log every match.<br><em>Track your decks.</em></h1>
  </div>
  <div class="phone"><img src="${shot("board-simple-landscape")}"></div>
</body></html>`;
}

/**
 * The App Store's creative assets over the painting: the product page header
 * (21:9) with the website hero's three lines, the search results picture
 * (3:2) with a headline and three upright phones. Apple crops them per
 * device, so the words and the top of the phones stay in its centred safe
 * area (`safe`); its best practices rule out logos, prices and web addresses.
 * A sideways board in the middle was tried and dropped (owner, 2026-12-24).
 */
const CREATIVE = {
  header: {
    width: 3840,
    height: 1646,
    safe: { w: 1646, h: 661 },
    position: "50% 42%",
    title: ["Keep score.", "Log every match.", "*Track your decks.*"],
    fontSize: 200,
    phones: [],
  },
  search: {
    width: 3840,
    height: 2560,
    safe: { w: 2168, h: 1030 },
    position: "50% 50%",
    title: ["Keep score *at the table*"],
    fontSize: 184,
    // Side phones first, so the middle one lies on top. `x` from the middle.
    phones: [
      { src: "home-v2", x: -700, y: 1180, w: 600, tilt: -7 },
      { src: "match-detail", x: 700, y: 1180, w: 600, tilt: 7 },
      { src: "board-simple", x: 0, y: 1040, w: 680, tilt: 0 },
    ],
  },
  // The website's link preview (scaled down to 1200×630). Not an App Store
  // picture, so it may carry the lettering.
  preview: {
    width: 3840,
    height: 2016,
    position: "50% 55%",
    wordmark: { top: 110, height: 250 },
    titleTop: 420,
    title: ["Keep score *at the table*"],
    fontSize: 168,
    phones: [
      { src: "home-v2", x: -630, y: 770, w: 530, tilt: -7 },
      { src: "match-detail", x: 630, y: 770, w: 530, tilt: 7 },
      { src: "board-simple", x: 0, y: 650, w: 590, tilt: 0 },
    ],
  },
  // The header of an X profile (scaled down to 1500×500). The profile picture
  // covers the bottom left corner and phones trim the top and bottom, so the
  // words sit right of the middle (`shift`) and the bottom darkens softly.
  banner: {
    width: 3840,
    height: 1280,
    safe: { h: 150 },
    shift: 300,
    position: "50% 6%",
    wordmark: { top: 330, height: 380 },
    titleTop: 780,
    title: ["Keep score. Log every match. *Track your decks.*"],
    fontSize: 104,
    phones: [],
  },
  // The launch post for social media (scaled down to 1920×1080).
  post: {
    width: 3840,
    height: 2160,
    position: "50% 55%",
    wordmark: { top: 120, height: 300 },
    titleTop: 480,
    title: ["Out now *on the App Store*"],
    fontSize: 184,
    credit: "Painting &amp; lettering by @amon.artwork",
    phones: [
      { src: "home-v2", x: -660, y: 880, w: 550, tilt: -7 },
      { src: "match-detail", x: 660, y: 880, w: 550, tilt: 7 },
      { src: "board-simple", x: 0, y: 760, w: 610, tilt: 0 },
    ],
  },
  // Thank-you post after the first days (1920×1080). Counts only what was
  // saved by accounts made since the launch.
  thanks: {
    width: 3840,
    height: 2160,
    safe: { h: 260 },
    position: "50% 55%",
    wordmark: { top: 330, height: 360 },
    titleTop: 800,
    title: ["Thank you *for a great start*"],
    fontSize: 150,
    stats: [
      ["30+", "accounts created"],
      ["20+", "decks imported"],
      ["15+", "matches played"],
    ],
    credit: "Painting &amp; lettering by @amon.artwork",
    phones: [],
  },
  // Call for Android testers (1920×1080), for the post that links to
  // /android-test. The link is in the picture too, for when it's shared on.
  testers: {
    width: 3840,
    height: 2160,
    safe: { h: 440 },
    position: "50% 55%",
    wordmark: { top: 170, height: 370 },
    titleTop: 640,
    title: ["Help me bring it", "*to Android*"],
    robot: true,
    fontSize: 200,
    subTop: 1120,
    subSize: 76,
    sub: "I'm looking for people who would like to test it.<br><em>Be the first to try the deckbuilder and sideboard guide.</em>",
    linkTop: 1860,
    link: "riftlog.net/android-test",
    credit: "Painting &amp; lettering by @amon.artwork<br>Android robot by Google, CC BY 3.0",
    phones: [],
  },
  // The reply under the thank-you post: what the next update brings, one picture each.
  "sneak-deckbuilder": {
    width: 3840,
    height: 2160,
    position: "50% 55%",
    wordmark: { top: 80, height: 170 },
    titleTop: 290,
    title: ["Sneak peek: *Deckbuilder*"],
    fontSize: 160,
    credit: "Painting &amp; lettering by @amon.artwork",
    phones: [
      { src: "builder-filter", x: -1440, y: 760, w: 600, tilt: -6 },
      { src: "builder-stats", x: 1440, y: 760, w: 600, tilt: 6 },
      { src: "builder-gallery", x: -745, y: 640, w: 650, tilt: -3 },
      { src: "builder-art", x: 745, y: 640, w: 650, tilt: 3 },
      { src: "builder", x: 0, y: 560, w: 700, tilt: 0 },
    ],
  },
  "sneak-sideboard": {
    width: 3840,
    height: 2160,
    position: "50% 55%",
    wordmark: { top: 80, height: 170 },
    titleTop: 290,
    title: ["Sneak peek: *Sideboard guide*"],
    fontSize: 160,
    credit: "Painting &amp; lettering by @amon.artwork",
    phones: [
      { src: "guide", x: -830, y: 600, w: 640, tilt: -5 },
      { src: "break-plan", x: 830, y: 600, w: 640, tilt: 5 },
      { src: "plan-editor", x: 0, y: 560, w: 700, tilt: 0 },
    ],
  },
};

/** The same robot head as the website's (`AndroidIcon`). */
const ROBOT = `<svg class="robot" viewBox="1 5 22 13" fill="#a6ade6"><path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24c-2.86-1.21-6.08-1.21-8.94 0L5.65 5.67c-.19-.29-.58-.38-.87-.2-.28.18-.37.54-.22.83L6.4 9.48C3.3 11.25 1.28 14.44 1 18h22c-.28-3.56-2.3-6.75-5.4-8.52zM7 15.25c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25zm10 0c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25z"/></svg>`;

/** Pictures for social media, scaled down to `width`. */
const SOCIAL = {
  post: { file: "launch-post.jpg", width: 1920 },
  thanks: { file: "thanks-post.jpg", width: 1920 },
  testers: { file: "android-testers.jpg", width: 1920 },
  "sneak-deckbuilder": { file: "sneak-deckbuilder.jpg", width: 1920 },
  "sneak-sideboard": { file: "sneak-sideboard.jpg", width: 1920 },
  banner: { file: "x-banner.jpg", width: 1500 },
};

function creativeHtml(f) {
  const top = f.titleTop ?? (f.height - f.safe.h) / 2;
  const phones = f.phones.map((p) => {
    const bezel = p.w * 0.026;
    const radius = p.w * 0.15;
    return `<div class="phone" style="left:${f.width / 2 + p.x - p.w / 2}px; top:${p.y}px; width:${p.w}px;
      padding:${bezel}px; border-radius:${radius}px; transform:rotate(${p.tilt}deg)"><img
      style="border-radius:${radius - bezel}px" src="${shot(p.src)}"></div>`;
  });
  return `<!DOCTYPE html><html><head><style>
  @font-face { font-family: SG; font-weight: 700; src: url("${FONT_BOLD}"); }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; }
  body { position: relative; background: #0d1b2a; font-family: SG, sans-serif; }
  .painting { position: absolute; inset: 0; background: url("${PAINTING_WIDE}") ${f.position} / cover;
    opacity: 0.8; }
  /* Portrait: the painting sits lower, its top melting into more of its sky,
     so the words don't cover the creature. */
  ${f.paintingTop ? `.sky { position: absolute; inset: 0 0 auto 0; height: 60%;
    background: url("${SKY}") center / cover; opacity: 0.6;
    mask-image: linear-gradient(to bottom, black 65%, transparent); }
  .painting { top: ${f.paintingTop}px; background-image: url("${PAINTING}"); opacity: 0.9;
    mask-image: linear-gradient(to bottom, transparent, rgb(0 0 0 / 0.35) 7%, black 20%); }
` : ""}
  /* One soft shade behind the middle, so the words stand out. */
  .shade { position: absolute; inset: 0; background: radial-gradient(ellipse 46% 56% at 50% 50%,
    rgb(13 27 42 / 0.8) 0%, rgb(13 27 42 / 0.66) 40%, rgb(13 27 42 / 0.28) 75%, rgb(13 27 42 / 0) 100%); }
  h1 { position: absolute; left: 0; right: 0; top: ${top}px; margin: 0; text-align: center;
    ${f.phones.length ? "" : `height: ${f.safe.h}px; display: grid; align-content: center;`}
    font-weight: 700; font-size: ${f.fontSize}px; line-height: 1.08; letter-spacing: -0.02em;
    color: #e4e5f2; text-shadow: 0 0 40px rgb(13 27 42 / 0.8), 0 4px 90px rgb(13 27 42 / 0.9); }
  h1 em { font-style: normal; color: #a6ade6; }
  .word { position: absolute; left: 50%; transform: translateX(-50%);
    filter: drop-shadow(0 6px 40px rgb(13 27 42 / 0.9)); }
  .credit { position: absolute; right: 90px; bottom: 60px; font-size: 48px; text-align: right; line-height: 1.35; color: #e4e5f2;
    text-shadow: 0 0 24px rgb(13 27 42 / 1), 0 0 60px rgb(13 27 42 / 1), 0 0 100px rgb(13 27 42 / 0.9); }
  .stats { position: absolute; left: 0; right: 0; top: 1130px; display: flex; justify-content: center; gap: 200px;
    text-align: center; color: #e4e5f2; font-size: 80px; line-height: 1.1;
    text-shadow: 0 0 30px rgb(13 27 42 / 1), 0 0 80px rgb(13 27 42 / 0.9); }
  .stats b { display: block; font-size: 300px; line-height: 1.05; letter-spacing: -0.02em; color: #a6ade6; }
  .robot { height: 0.72em; margin-left: 0.3em; vertical-align: -0.02em; filter: drop-shadow(0 0 40px rgb(13 27 42 / 0.9)); }
  .sub { position: absolute; left: 0; right: 0; top: ${f.subTop}px; text-align: center; font-size: ${f.subSize}px; line-height: 1.45; color: #e4e5f2;
    text-shadow: 0 0 30px rgb(13 27 42 / 1), 0 0 80px rgb(13 27 42 / 0.9); }
  .sub em { font-style: normal; color: #a6ade6; }
  .link { position: absolute; left: 50%; top: ${f.linkTop}px; transform: translateX(-50%); padding: 44px 96px;
    border-radius: 999px; background: #8b93d9; color: #0d1b2a; font-size: 92px; line-height: 1; white-space: nowrap;
    box-shadow: 0 20px 90px rgb(13 27 42 / 0.9), 0 0 120px rgb(139 147 217 / 0.45); }
  .phone { position: absolute; background: #05070c;
    box-shadow: 0 0 0 4px rgb(166 173 230 / 0.4), 0 60px 160px rgb(0 0 0 / 0.6),
      0 0 200px rgb(139 147 217 / 0.3); }
  .phone img { display: block; width: 100%; aspect-ratio: 1290 / 2796; }
  ${f.shift ? `h1, .word, .shade { translate: ${f.shift}px 0; }
  .floor { position: absolute; inset: 55% 0 0 0;
    background: linear-gradient(to bottom, transparent, rgb(13 27 42 / 0.6) 55%, rgb(13 27 42 / 0.97)); }` : ""}
</style></head><body>
  ${f.paintingTop ? '<div class="sky"></div><div class="painting"></div>' : '<div class="painting"></div><div class="shade"></div>'}
  ${f.shift ? '<div class="floor"></div>' : ""}
  ${f.wordmark ? `<img class="word" style="top:${f.wordmark.top}px; height:${f.wordmark.height}px" src="${WORDMARK}">` : ""}
  <h1><span>${titleHtml(f.title)}${f.robot ? ROBOT : ""}</span></h1>
  ${f.sub ? `<div class="sub">${f.sub}</div>` : ""}
  ${f.stats ? `<div class="stats">${f.stats.map(([n, label]) => `<div><b>${n}</b>${label}</div>`).join("")}</div>` : ""}
  ${phones.join("\n")}
  ${f.link ? `<div class="link">${f.link}</div>` : ""}
  ${f.credit ? `<div class="credit">${f.credit}</div>` : ""}
</body></html>`;
}

/**
 * Goes under every post about Riftlog: where to send feedback. Words on the
 * left, the profile page large on the right with that one row lifted out.
 * Take `profile` without the "Feedback inbox" row, only admins see that one.
 */
const FEEDBACK = { width: 3840, height: 2160 };

function feedbackHtml() {
  const f = FEEDBACK;
  const phone = { x: 2150, y: 120, w: 1360 };
  const bezel = phone.w * 0.026;
  const radius = phone.w * 0.15;
  const scale = (phone.w - 2 * bezel) / 1290;
  const row = { x: 62, y: 1482, w: 1166, h: 166 };
  const k = scale * 1.25;
  const left = phone.x + bezel + (row.x + row.w / 2) * scale - (row.w * k) / 2;
  const top = phone.y + bezel + (row.y + row.h / 2) * scale - (row.h * k) / 2;
  return `<!DOCTYPE html><html><head><style>
  @font-face { font-family: SG; font-weight: 500; src: url("${FONT_MEDIUM}"); }
  @font-face { font-family: SG; font-weight: 700; src: url("${FONT_BOLD}"); }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: ${f.width}px; height: ${f.height}px; overflow: hidden; }
  body { position: relative; background: #0d1b2a; font-family: SG, sans-serif; color: #e4e5f2; }
  .sky { position: absolute; inset: 0; background: url("${SKY}") center / cover; opacity: 0.45;
    mask-image: linear-gradient(to bottom, black 20%, rgb(0 0 0 / 0.4)); }
  .glow { position: absolute; left: ${phone.x + phone.w / 2 - 1500}px; top: ${top - 1300}px; width: 3000px; height: 2800px;
    background: radial-gradient(closest-side, rgb(139 147 217 / 0.35), transparent); }
  .copy { position: absolute; left: 240px; top: 0; width: 1750px; height: 100%;
    display: flex; flex-direction: column; justify-content: center; align-items: flex-start; }
  .copy img { height: 180px; }
  h1 { margin: 110px 0 0; font-weight: 700; font-size: 236px; line-height: 1.04; letter-spacing: -0.025em;
    text-shadow: 0 4px 60px rgb(13 27 42 / 0.6); }
  h1 em { font-style: normal; color: #a6ade6; }
  p { margin: 80px 0 0; font-weight: 500; font-size: 96px; text-shadow: 0 2px 40px rgb(13 27 42 / 0.6); }
  .phone { position: absolute; left: ${phone.x}px; top: ${phone.y}px; width: ${phone.w}px; padding: ${bezel}px;
    border-radius: ${radius}px; background: #05070c;
    box-shadow: 0 0 0 5px rgb(166 173 230 / 0.35), 0 80px 200px rgb(0 0 0 / 0.55); }
  .phone img { display: block; width: 100%; aspect-ratio: 1290 / 2796; border-radius: ${radius - bezel}px; }
  .row { position: absolute; left: ${left}px; top: ${top}px; width: ${row.w * k}px; height: ${row.h * k}px;
    border-radius: ${44 * k}px;
    background: url("${shot("profile")}") ${-row.x * k}px ${-row.y * k}px / ${1290 * k}px auto;
    box-shadow: 0 0 0 10px #a6ade6, 0 0 110px rgb(139 147 217 / 0.8), 0 40px 100px rgb(0 0 0 / 0.6); }
</style></head><body>
  <div class="sky"></div>
  <div class="glow"></div>
  <div class="copy"><img src="${WORDMARK}"><h1>Got feedback?<br><em>Tell me.</em></h1><p>Profile → Send feedback</p></div>
  <div class="phone"><img src="${shot("profile")}"></div>
  <div class="row"></div>
</body></html>`;
}

/**
 * The Instagram launch post: five 4:5 pictures to swipe through. The cover is
 * the launch scene in portrait, three store slides follow in this shape, and
 * the last one shows the painting itself, whole, for the artist.
 */
const INSTAGRAM = {
  width: 1080,
  height: 1350,
  titleTop: 76,
  title: 88,
  sub: 38,
  phoneTop: 390,
  phoneWidth: 640,
};

const INSTAGRAM_COVER = {
  width: 2160,
  height: 2700,
  position: "3% 50%",
  paintingTop: 880,
  wordmark: { top: 120, height: 330 },
  titleTop: 500,
  title: ["Out now", "*on the App Store*"],
  fontSize: 190,
  phones: [{ src: "board-simple", x: 520, y: 1070, w: 700, tilt: 6 }],
};

const slide = (name, changes) => ({ ...SLIDES.find((s) => s.name === name), ...changes });

/** The call for Android testers on Instagram: the ask, then the two new things. */
const INSTAGRAM_TESTERS_COVER = {
  width: 2160,
  height: 2700,
  position: "3% 50%",
  paintingTop: 1060,
  safe: { h: 430 },
  wordmark: { top: 130, height: 330 },
  titleTop: 530,
  title: ["Help me bring it", "*to Android*"],
  robot: true,
  fontSize: 190,
  subTop: 990,
  subSize: 72,
  sub: "I'm looking for people who would like to test it.<br>Be the first to try the deckbuilder and sideboard guide.",
  linkTop: 2340,
  link: "riftlog.net/android-test",
  credit: "Art by @amon.artwork · Android robot by Google, CC BY 3.0",
  phones: [],
};

function instagramSlides() {
  const lift = (name, top) => {
    const { callout } = SLIDES.find((s) => s.name === name);
    return slide(name, { callout: { ...callout, top } });
  };
  return [
    // The whole phone, so both players' halves show.
    slide("keep-score", { brand: false, painting: false, phones: [{ src: "board-simple", scale: 0.66 }] }),
    lift("history", 0.68),
    slide("decks", {
      phones: [
        { src: "deck-gallery", x: -0.2, rotate: -6, scale: 0.8, y: 0.02 },
        { src: "card-sheet", x: 0.2, rotate: 6, scale: 0.8, y: 0.04 },
      ],
    }),
  ];
}

function instagramArtHtml(f) {
  const base = slideHtml(
    { title: ["Original art,", "*no AI*"], sub: "Painting, icon and lettering by @amon.artwork", phones: [] },
    f,
  );
  return base.replace(
    "</body>",
    `<img src="${PAINTING}" style="position:absolute;left:40px;top:490px;width:1000px;border-radius:28px;
      box-shadow:0 0 0 3px rgb(166 173 230 / 0.4), 0 30px 90px rgb(0 0 0 / 0.6)"></body>`,
  );
}

const instagramPage = (s) => [s.name, slideHtml(s, INSTAGRAM), INSTAGRAM];
const INSTAGRAM_POSTS = {
  instagram: () => [
    ["cover", creativeHtml(INSTAGRAM_COVER), INSTAGRAM_COVER],
    ...instagramSlides().map(instagramPage),
    ["art", instagramArtHtml(INSTAGRAM), INSTAGRAM],
  ],
  "instagram-android": () => [
    ["cover", creativeHtml(INSTAGRAM_TESTERS_COVER), INSTAGRAM_TESTERS_COVER],
    instagramPage(slide("deckbuilder", { sub: "Pick your legend and start building." })),
    instagramPage(slide("sideboard-guide", { sub: "Make as many plans per legend as you need." })),
    // What it's for: on the break it stays hidden until tapped.
    instagramPage({
      name: "between-games",
      title: ["Check it", "*between games*"],
      sub: "Your plan stays hidden until you tap it.",
      phones: [{ src: "break-plan", scale: 0.84, y: 0.115 }],
      callout: { src: "break-closed", crop: { x: 60, y: 1534, w: 1171, h: 142 }, top: 0.283, width: 0.72, dim: false },
    }),
  ],
};

async function renderInstagram(post, tmp) {
  const dir = path.join(OUT, "social", post);
  await mkdir(dir, { recursive: true });
  const pages = INSTAGRAM_POSTS[post]();
  for (const [i, [name, html, f]] of pages.entries()) {
    const png = path.join(tmp, `instagram-${name}.png`);
    await render(html, f, png, tmp);
    const file = path.join(dir, `${i + 1}-${name}.jpg`);
    await sharp(png)
      .resize(INSTAGRAM.width, INSTAGRAM.height)
      .jpeg({ quality: 93, chromaSubsampling: "4:4:4" })
      .toFile(file);
    console.log(`✓ ${path.relative(WEB, file)}`);
  }
}

async function render(html, f, file, tmp) {
  const page = path.join(tmp, "slide.html");
  const png = path.join(tmp, "slide.png");
  await writeFile(page, html);
  await run(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--allow-file-access-from-files",
    "--run-all-compositor-stages-before-draw",
    "--virtual-time-budget=5000",
    `--user-data-dir=${path.join(tmp, "profile")}`,
    `--window-size=${f.width},${f.height}`,
    `--screenshot=${png}`,
    url(page),
  ]);
  // Opaque, exactly the store size.
  await sharp(await readFile(png))
    .resize(f.width, f.height, { fit: "cover", position: "top" })
    .flatten({ background: "#0d1b2a" })
    .png()
    .toFile(file);
}

async function main() {
  const only = process.argv[2];
  const tmp = await mkdtemp(path.join(os.tmpdir(), "riftlog-store-"));
  try {
    for (const [store, f] of Object.entries(FORMATS)) {
      await mkdir(path.join(OUT, store), { recursive: true });
      const slides = SLIDES.filter((s) => !s.stores || s.stores.includes(store));
      for (const [i, slide] of slides.entries()) {
        if (only && slide.name !== only && store !== only) continue;
        const file = path.join(OUT, store, `${String(i + 1).padStart(2, "0")}-${slide.name}.png`);
        await render(slideHtml(slide, f), f, file, tmp);
        console.log(`✓ ${path.relative(WEB, file)}`);
      }
    }
    for (const post of Object.keys(INSTAGRAM_POSTS)) {
      if (!only || only === post) await renderInstagram(post, tmp);
    }
    if (!only || only === "feature") {
      const file = path.join(OUT, "android", "feature-graphic.png");
      await render(featureHtml(), FEATURE, file, tmp);
      console.log(`✓ ${path.relative(WEB, file)}`);
    }
    if (!only || only === "feedback") {
      const png = path.join(tmp, "feedback.png");
      const file = path.join(OUT, "social", "feedback.jpg");
      await mkdir(path.dirname(file), { recursive: true });
      await render(feedbackHtml(), FEEDBACK, png, tmp);
      await sharp(png).resize(1920).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toFile(file);
      console.log(`✓ ${path.relative(WEB, file)}`);
    }
    for (const [name, f] of Object.entries(CREATIVE)) {
      if (only && only !== "creative" && only !== name) continue;
      await mkdir(path.join(OUT, "ios-creative"), { recursive: true });
      const png = path.join(tmp, `creative-${name}.png`);
      await render(creativeHtml(f), f, png, tmp);
      if (name === "preview") {
        await sharp(png)
          .resize(1200, 630)
          .jpeg({ quality: 88, chromaSubsampling: "4:4:4" })
          .toFile(OG_IMAGE);
        console.log(`✓ ${path.relative(WEB, OG_IMAGE)}`);
        continue;
      }
      if (SOCIAL[name]) {
        const file = path.join(OUT, "social", SOCIAL[name].file);
        await mkdir(path.dirname(file), { recursive: true });
        await sharp(png)
          .resize(SOCIAL[name].width)
          .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
          .toFile(file);
        console.log(`✓ ${path.relative(WEB, file)}`);
        continue;
      }
      // Search as JPEG (the PNG is over 11 MB); the header has to be a PNG.
      const file = path.join(OUT, "ios-creative", name === "search" ? "search.jpg" : `${name}.png`);
      if (name === "search") {
        await sharp(png).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toFile(file);
      } else {
        await copyFile(png, file);
      }
      console.log(`✓ ${path.relative(WEB, file)}`);
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
