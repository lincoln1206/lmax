import { mkdir, readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import sharp from "sharp";

const root = process.cwd();
const rawDir = join(root, "assets", "cases-raw");
const outDir = join(root, "public", "cases");
const publicDir = join(root, "public");

await mkdir(outDir, { recursive: true });
await mkdir(publicDir, { recursive: true });

const files = (await readdir(rawDir)).filter((file) => extname(file).toLowerCase() === ".png");

for (const file of files) {
  const input = join(rawDir, file);
  const base = file.replace(/\.png$/i, "");
  const webp = join(outDir, `${base}.webp`);
  const jpg = join(outDir, `${base}.jpg`);

  const image = sharp(input).rotate().resize({ width: 1440, withoutEnlargement: true });

  await image
    .clone()
    .webp({ quality: 78, effort: 6 })
    .toFile(webp);

  await image
    .clone()
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(jpg);

console.log(`optimized ${file}`);
}

const brandSrc = join(root, "assets", "brand", "logo.png");
const logo = sharp(brandSrc).rotate();
const meta = await logo.metadata();
const width = meta.width ?? 1024;
const height = meta.height ?? 1024;

const pad = Math.round(Math.min(width, height) * 0.08);
await sharp(brandSrc)
  .extend({
    top: pad,
    bottom: pad,
    left: pad,
    right: pad,
    background: { r: 5, g: 7, b: 13, alpha: 1 },
  })
  .resize({ width: 720, withoutEnlargement: true })
  .png({ compressionLevel: 9 })
  .toFile(join(publicDir, "logo.png"));

const markHeight = Math.round(height * 0.62);
await sharp(brandSrc)
  .extract({ left: 0, top: 0, width, height: markHeight })
  .resize(192, 192, { fit: "contain", background: { r: 5, g: 7, b: 13, alpha: 1 } })
  .png()
  .toFile(join(publicDir, "logo-mark.png"));

await sharp(brandSrc)
  .extract({ left: 0, top: 0, width, height: markHeight })
  .resize(180, 180, { fit: "contain", background: { r: 5, g: 7, b: 13, alpha: 1 } })
  .png()
  .toFile(join(publicDir, "apple-touch-icon.png"));

const ogBase = sharp({
  create: {
    width: 1200,
    height: 630,
    channels: 3,
    background: { r: 5, g: 10, b: 20 },
  },
});

const logoOg = await sharp(brandSrc).resize({ height: 420, withoutEnlargement: true }).png().toBuffer();
await ogBase
  .composite([{ input: logoOg, gravity: "center" }])
  .png()
  .toFile(join(publicDir, "og.png"));

console.log("generated logo, mark, apple-touch-icon and og.png");
