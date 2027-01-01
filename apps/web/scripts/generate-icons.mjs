// Builds every Riftlog icon, and the wordmark copies, from the owner's art in
// apps/web/assets/brand/:
//
//   app-icon-art.png    the creature (Baron) on a flat slate ground (2141×2134)
//   wordmark-art.png    "RIFTLOG" lettering on a transparent canvas
//   hero-background.jpg the hero painting (its sky becomes the page's sky)
//
//   pnpm --filter @riftlog/web icons
//
// Writes:
//   apps/web/src/app/favicon.ico, icon.png           browser tab
//   apps/web/src/app/apple-icon.png                  iOS home screen bookmark
//   apps/web/assets/wordmark.png                     lettering (trimmed)
//   apps/web/assets/brand-mark.png                   header badge
//   apps/web/public/email/header.png                 badge + lettering, emails
//   apps/web/assets/sky.webp                         the website's background sky
//   apps/mobile/assets/images/icon.png               iOS app icon (full bleed)
//   apps/mobile/assets/images/android-icon-*.png     Android adaptive layers
//   apps/mobile/assets/images/splash-icon.png        launch screen mark
//   apps/mobile/assets/images/favicon.png            Expo web favicon
//   apps/mobile/assets/images/wordmark.png           lettering (trimmed)
//   apps/mobile/assets/images/sky.webp               behind the deck picture
//   apps/web/store-screenshots/android/play-icon.png Google Play listing icon
//
// The drawing itself is never changed, only re-grounded and framed: the
// creature is cut out of its slate ground (flood fill from the edges, edge
// pixels un-mixed from the slate so no halo is left), its body's flat cut
// fades out, and it's set on an indigo ground that belongs to the app's
// palette, with a soft periwinkle backlight so the dark body stays visible.
// Every icon, down to the browser tab, is the same picture.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const WEB = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BRAND = path.join(WEB, "assets", "brand");
const MOBILE_IMAGES = path.join(WEB, "..", "mobile", "assets", "images");

const ICON_ART = path.join(BRAND, "app-icon-art.png");
const WORDMARK_ART = path.join(BRAND, "wordmark-art.png");

/** The art's flat ground, cut away. */
const SLATE = [81, 101, 125]; // #51657D

/**
 * The new ground: an indigo radial, lit evenly from the middle (a hotspot
 * behind the head looked odd). Its outer stop is also app.json's Android
 * adaptive backgroundColor.
 */
const GROUND_STOPS = [
  [0, "#363C7A"],
  [0.6, "#232958"],
  [1, "#111633"],
];
const GROUND_CENTER = { cx: 0.5, cy: 0.5, r: 0.72 };

/** Backlight behind the creature: accent-soft, blurred out of its shape. */
const BACKLIGHT = { rgb: [166, 173, 230], opacity: 0.42, sigma: 70 }; // sigma in art px

/** The body's flat cut fades out between these rows (art px). */
const FADE = [1600, 1850];

/**
 * The one framing every icon uses, in the art's own pixels (the cutout is
 * padded, so the box may reach past its edges): the whole creature with a
 * little room around it.
 */
const FULL = { left: 15, top: -150, side: 2100 };
const PAD = 700;

/** The creature as RGBA on transparent, plus its backlight, padded by PAD. */
async function creatureLayers() {
  const { data, info } = await sharp(ICON_ART).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const dist = (p) =>
    Math.abs(data[p * 3] - SLATE[0]) + Math.abs(data[p * 3 + 1] - SLATE[1]) + Math.abs(data[p * 3 + 2] - SLATE[2]);

  // Flood-fill the slate in from the edges.
  const ground = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const p = stack.pop();
    if (ground[p] || dist(p) >= 14) continue;
    ground[p] = 1;
    const x = p % W;
    if (x > 0) stack.push(p - 1);
    if (x < W - 1) stack.push(p + 1);
    if (p >= W) stack.push(p - W);
    if (p < W * (H - 1)) stack.push(p + W);
  }
  const near = (p, x, d) =>
    (x >= d && ground[p - d]) ||
    (x < W - d && ground[p + d]) ||
    (p >= d * W && ground[p - d * W]) ||
    (p < W * (H - d) && ground[p + d * W]);

  // Edge pixels are ink mixed with slate: take the slate back out.
  const inkToSlate = SLATE[0] + SLATE[1] + SLATE[2];
  const out = Buffer.alloc(W * H * 4);
  const alpha = Buffer.alloc(W * H);
  for (let p = 0; p < W * H; p++) {
    if (ground[p]) continue;
    const x = p % W;
    const y = (p - x) / W;
    const a = near(p, x, 1) || near(p, x, 2) ? Math.min(1, dist(p) / (inkToSlate * 0.55)) : 1;
    if (a <= 0) continue;
    const t = y <= FADE[0] ? 1 : y >= FADE[1] ? 0 : 1 - (y - FADE[0]) / (FADE[1] - FADE[0]);
    const fade = t * t * (3 - 2 * t); // smoothstep
    for (let c = 0; c < 3; c++) {
      out[p * 4 + c] = Math.max(0, Math.min(255, Math.round((data[p * 3 + c] - (1 - a) * SLATE[c]) / a)));
    }
    alpha[p] = Math.round(255 * a * fade);
    out[p * 4 + 3] = alpha[p];
  }

  const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
  const pad = { top: PAD, bottom: PAD, left: PAD, right: PAD, background: transparent };
  const creature = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).extend(pad).png().toBuffer();

  const light = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p++) {
    light[p * 4] = BACKLIGHT.rgb[0];
    light[p * 4 + 1] = BACKLIGHT.rgb[1];
    light[p * 4 + 2] = BACKLIGHT.rgb[2];
    light[p * 4 + 3] = Math.round(alpha[p] * BACKLIGHT.opacity);
  }
  const padded = await sharp(light, { raw: { width: W, height: H, channels: 4 } }).extend(pad).png().toBuffer();
  const backlight = await sharp(padded).blur(BACKLIGHT.sigma).png().toBuffer();
  return { creature, backlight };
}

/** The indigo ground as a square PNG. `view` maps it into a larger layer. */
function ground(size, view = { offset: 0, scale: 1 }) {
  const { cx, cy, r } = GROUND_CENTER;
  const stops = GROUND_STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><radialGradient id="g" cx="${view.offset + cx * view.scale}" cy="${view.offset + cy * view.scale}" r="${r * view.scale}">${stops}</radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** The creature and its backlight cropped to `box`, on transparent. */
async function figure(layers, box, size) {
  const crop = (buf) =>
    sharp(buf)
      .extract({ left: box.left + PAD, top: box.top + PAD, width: box.side, height: box.side })
      .resize(size, size, { kernel: "lanczos3" })
      .png()
      .toBuffer();
  const [light, body] = await Promise.all([crop(layers.backlight), crop(layers.creature)]);
  return sharp(light).composite([{ input: body }]).png().toBuffer();
}

/** A finished square icon: ground + figure, opaque. */
async function tile(layers, box, size) {
  return sharp(await ground(size))
    .composite([{ input: await figure(layers, box, size) }])
    .removeAlpha()
    .png()
    .toBuffer();
}

/** Rounds a square PNG's corners (transparent outside). */
async function rounded(pngData, size, radius = size * 0.2237) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`,
  );
  return sharp(pngData).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

const clear = (size) =>
  sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });

/**
 * Android adaptive layers (108dp, of which the middle 72dp show): the FULL
 * framing at 64% of the layer, so a circular mask keeps the horns and the
 * cards; the ground layer is the same gradient, mapped to match.
 */
const ANDROID_SCALE = 0.64;
async function androidLayers(layers, size) {
  const inner = Math.round(size * ANDROID_SCALE);
  const offset = Math.round((size - inner) / 2);
  const fig = await figure(layers, FULL, inner);
  const foreground = await clear(size).composite([{ input: fig, left: offset, top: offset }]).png().toBuffer();
  const background = await ground(size, { offset: offset / size, scale: ANDROID_SCALE });
  return { foreground, background };
}

/** Android 13+ themed icon: the creature's silhouette in white (no backlight). */
async function androidMonochrome(layers, size) {
  const inner = Math.round(size * ANDROID_SCALE);
  const offset = Math.round((size - inner) / 2);
  const cropped = await sharp(layers.creature)
    .extract({ left: FULL.left + PAD, top: FULL.top + PAD, width: FULL.side, height: FULL.side })
    .png()
    .toBuffer();
  const body = await sharp(cropped).resize(inner, inner).extractChannel(3).raw().toBuffer();
  const out = Buffer.alloc(inner * inner * 4, 255);
  for (let p = 0; p < body.length; p++) out[p * 4 + 3] = body[p];
  const silhouette = await sharp(out, { raw: { width: inner, height: inner, channels: 4 } }).png().toBuffer();
  return clear(size).composite([{ input: silhouette, left: offset, top: offset }]).png().toBuffer();
}

/** The lettering, trimmed to its ink, at `height` px tall. */
async function wordmark(height) {
  const trimmed = await sharp(WORDMARK_ART).trim({ threshold: 1 }).toBuffer();
  return sharp(trimmed).resize({ height, kernel: "lanczos3" }).png({ compressionLevel: 9 }).toBuffer();
}

/**
 * The website's background: the hero painting's sky — the clean stretch
 * above the wall and right of the creature's horns — mirrored below itself
 * so the tile is taller and has no seam, and softened a touch (it's shown
 * large and dim behind the whole page).
 */
const SKY = { left: 600, top: 0, width: 1320, height: 230 };
async function sky() {
  const strip = await sharp(path.join(BRAND, "hero-background.jpg")).extract(SKY).toBuffer();
  const flipped = await sharp(strip).flip().toBuffer();
  const tall = await sharp({
    create: { width: SKY.width, height: SKY.height * 2, channels: 3, background: "#000" },
  })
    .composite([
      { input: strip, left: 0, top: 0 },
      { input: flipped, left: 0, top: SKY.height },
    ])
    .png()
    .toBuffer();
  return sharp(tall).blur(2).webp({ quality: 72 }).toBuffer();
}

/** A single-image .ico wrapping a PNG (supported by every current browser). */
function ico(pngData, size) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size, 6); // width
  header.writeUInt8(size, 7); // height
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(pngData.length, 14);
  header.writeUInt32LE(22, 18); // image data offset
  return Buffer.concat([header, pngData]);
}

/** Badge and lettering side by side in one picture, for the emails' header. */
async function emailHeader(layers, height) {
  const badge = await rounded(await tile(layers, FULL, height), height, height * 0.3);
  const letters = await wordmark(height);
  const { width } = await sharp(letters).metadata();
  const gap = Math.round(height * 0.3);
  return sharp({
    create: { width: height + gap + width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: badge, left: 0, top: 0 },
      { input: letters, left: height + gap, top: 0 },
    ])
    .png()
    .toBuffer();
}

async function main() {
  await mkdir(MOBILE_IMAGES, { recursive: true });
  await mkdir(path.join(WEB, "store-screenshots/android"), { recursive: true });

  const layers = await creatureLayers();
  const android = await androidLayers(layers, 1024);

  const outputs = [
    // Web: /favicon.ico for browsers that ask for it, a PNG for the rest.
    // 96 px: Google wants more than 48 for its search results.
    [path.join(WEB, "src/app/favicon.ico"), ico(await rounded(await tile(layers, FULL, 96), 96), 96)],
    [path.join(WEB, "src/app/icon.png"), await rounded(await tile(layers, FULL, 192), 192)],
    // Apple touch icon: opaque; iOS rounds it.
    [path.join(WEB, "src/app/apple-icon.png"), await tile(layers, FULL, 180)],
    // Site header: the badge (the app icon, rounded like the old badge: 9 on 30)
    // and the lettering beside it; also the link preview.
    [path.join(WEB, "assets/brand-mark.png"), await rounded(await tile(layers, FULL, 168), 168, 168 * 0.3)],
    [path.join(WEB, "assets/wordmark.png"), await wordmark(240)],
    [path.join(WEB, "assets/sky.webp"), await sky()],
    // …and behind the app's deck picture.
    [path.join(MOBILE_IMAGES, "sky.webp"), await sky()],
    // Emails load it from riftlog.net, shown 44 px tall (@3x).
    [path.join(WEB, "public/email/header.png"), await emailHeader(layers, 132)],
    // iOS app icon: full bleed, opaque; iOS applies the rounded mask.
    [path.join(MOBILE_IMAGES, "icon.png"), await tile(layers, FULL, 1024)],
    // Android adaptive: the ground behind, the creature (transparent) in front.
    [path.join(MOBILE_IMAGES, "android-icon-background.png"), android.background],
    [path.join(MOBILE_IMAGES, "android-icon-foreground.png"), android.foreground],
    [path.join(MOBILE_IMAGES, "android-icon-monochrome.png"), await androidMonochrome(layers, 1024)],
    // Launch screen: the icon as a rounded tile on the app's dark background
    // (app.json shows it 200pt wide: 600 px covers @3x).
    [path.join(MOBILE_IMAGES, "splash-icon.png"), await rounded(await tile(layers, FULL, 600), 600)],
    [path.join(MOBILE_IMAGES, "favicon.png"), await rounded(await tile(layers, FULL, 48), 48)],
    // The lettering for the intro's welcome page and sign-in: 48pt @3x.
    [path.join(MOBILE_IMAGES, "wordmark.png"), await wordmark(144)],
    // Google Play's listing icon: 512 px, full bleed, opaque; Play rounds it.
    [path.join(WEB, "store-screenshots/android/play-icon.png"), await tile(layers, FULL, 512)],
  ];

  for (const [file, data] of outputs) {
    await writeFile(file, data);
    console.log(`✓ ${path.relative(path.join(WEB, ".."), file)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
