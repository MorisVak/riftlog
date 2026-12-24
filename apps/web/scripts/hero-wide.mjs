// Makes a wider COPY of the owner's hero painting, so it fills the hero from
// edge to edge without blurred sides or zooming in.
//
//   node apps/web/scripts/hero-wide.mjs
//
// Reads  assets/brand/hero-background.jpg  (never changed)
// Writes assets/brand/hero-wide.jpg
//
// Nothing is moved, cut or repainted. The picture is only stretched sideways,
// smoothly: the creatures at the left and right hardly, the wall between more.

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const BRAND = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "assets", "brand");

/** Stretch per source column, [x, factor]; eased between the points. */
const STRETCH = [
  [0, 1.06],
  [540, 1.06],
  [760, 1.36],
  [1560, 1.36],
  [1760, 1.1],
  [1920, 1.1],
];

function stretchAt(x) {
  const i = Math.max(1, STRETCH.findIndex(([at]) => at >= x));
  const [x0, a] = STRETCH[i - 1];
  const [x1, b] = STRETCH[i];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  return a + (b - a) * t * t * (3 - 2 * t);
}

const { data, info } = await sharp(path.join(BRAND, "hero-background.jpg"))
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;

// Where each source column lands, then the source position of each output one.
const lands = new Float64Array(w + 1);
for (let x = 0; x < w; x++) lands[x + 1] = lands[x] + stretchAt(x);
const W = Math.round(lands[w]);
const out = Buffer.alloc(W * h * 3);
let s = 0;
for (let X = 0; X < W; X++) {
  while (s < w - 1 && lands[s + 1] <= X) s++;
  const pos = s + (X - lands[s]) / (lands[s + 1] - lands[s]);
  const a = Math.min(w - 1, Math.floor(pos));
  const b = Math.min(w - 1, a + 1);
  const t = pos - a;
  for (let y = 0; y < h; y++) {
    for (let c = 0; c < 3; c++) {
      out[(y * W + X) * 3 + c] = Math.round(
        data[(y * w + a) * 3 + c] * (1 - t) + data[(y * w + b) * 3 + c] * t,
      );
    }
  }
}
await sharp(out, { raw: { width: W, height: h, channels: 3 } })
  .jpeg({ quality: 88 })
  .toFile(path.join(BRAND, "hero-wide.jpg"));
console.log(`hero-wide.jpg ${W}×${h}`);
