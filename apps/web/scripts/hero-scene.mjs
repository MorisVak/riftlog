// Makes the pictures the moving hero draws from (public/hero/*.avif) out of
// assets/brand/hero-wide.jpg: `pnpm --filter @riftlog/web hero-scene`.
// Needed only when the painting or hero-scene-masks.js changes.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const CHROME =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const root = join(import.meta.dirname, "..");
const art = join(root, "assets/brand/hero-wide.jpg");
const out = join(root, process.env.OUT ?? "public/hero");
const dir = mkdtempSync(join(tmpdir(), "hero-scene-"));

const page = `<!doctype html><meta charset="utf-8"><body><script>window.ART="data:image/jpeg;base64,${readFileSync(art, "base64")}"</script>
<script>${readFileSync(join(import.meta.dirname, "hero-scene-masks.js"), "utf8")}</script>
<script>result.then((r)=>fetch("/done",{method:"POST",body:JSON.stringify(r)}))</script>`;

let chrome;
let server;
try {
  const made = await new Promise((done, failed) => {
    server = createServer(async (req, res) => {
      if (req.url !== "/done") {
        res.setHeader("content-type", "text/html");
        return res.end(req.url === "/" ? page : "");
      }
      const parts = [];
      for await (const part of req) parts.push(part);
      res.end();
      done(JSON.parse(Buffer.concat(parts).toString()));
    }).listen(0, "127.0.0.1", () => {
      chrome = spawn(CHROME, [
        "--headless",
        `--user-data-dir=${dir}`,
        `http://127.0.0.1:${server.address().port}/`,
      ]);
      chrome.on("error", failed);
    });
    setTimeout(() => failed(new Error("Chrome took too long")), 60_000).unref();
  });
  const avif = (quality) => ({
    quality,
    chromaSubsampling: "4:4:4",
    effort: 4,
  });
  const png = (name) =>
    sharp(Buffer.from(made[name].split(",")[1], "base64")).removeAlpha();
  await Promise.all([
    sharp(art).resize(1920).avif(avif(58)).toFile(join(out, "art.avif")),
    png("plate").resize(1200).avif(avif(50)).toFile(join(out, "plate.avif")),
    png("mask").avif(avif(68)).toFile(join(out, "mask.avif")),
    png("crack").avif(avif(55)).toFile(join(out, "crack.avif")),
    png("float").avif(avif(68)).toFile(join(out, "float.avif")),
  ]);
} finally {
  server?.closeAllConnections();
  server?.close();
  if (chrome?.exitCode === null) {
    chrome.kill();
    await new Promise((gone) => chrome.once("exit", gone));
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
}
