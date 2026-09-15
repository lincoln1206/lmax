import { mkdir, readdir, copyFile, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import sharp from "sharp";

const root = process.cwd();
const rawDir = join(root, "assets", "cases-raw");
const outDir = join(root, "public", "cases");
const publicDir = join(root, "public");
const techDir = join(publicDir, "tech");
const brandDir = join(root, "assets", "brand");

await mkdir(outDir, { recursive: true });
await mkdir(publicDir, { recursive: true });
await mkdir(techDir, { recursive: true });

const files = (await readdir(rawDir)).filter((file) => extname(file).toLowerCase() === ".png");

for (const file of files) {
  const input = join(rawDir, file);
  const base = file.replace(/\.png$/i, "");
  const image = sharp(input).rotate().resize({ width: 1440, withoutEnlargement: true });

  await image.clone().webp({ quality: 78, effort: 6 }).toFile(join(outDir, `${base}.webp`));
  await image.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(join(outDir, `${base}.jpg`));
  console.log(`optimized ${file}`);
}

function isMatte(r, g, b) {
  return r < 22 && g < 22 && b < 26;
}

function knockOutBlack(data, width, height) {
  const pixels = Uint8Array.from(data);
  const visited = new Uint8Array(width * height);
  const stack = [];

  for (let x = 0; x < width; x++) {
    stack.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    stack.push(y * width, y * width + width - 1);
  }

  while (stack.length) {
    const idx = stack.pop();
    if (idx < 0 || idx >= width * height || visited[idx]) continue;
    visited[idx] = 1;
    const o = idx * 4;
    if (!isMatte(pixels[o], pixels[o + 1], pixels[o + 2])) continue;
    pixels[o + 3] = 0;
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x > 0) stack.push(idx - 1);
    if (x + 1 < width) stack.push(idx + 1);
    if (y > 0) stack.push(idx - width);
    if (y + 1 < height) stack.push(idx + width);
  }

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luma < 10 && b - r < 12) {
      pixels[i + 3] = 0;
    }
  }

  return pixels;
}

async function transparentMark(input, size) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const punched = knockOutBlack(data, info.width, info.height);
  return sharp(punched, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .trim({ threshold: 8 })
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 });
}

const markSrc = join(brandDir, "logo-mark.jpg");
const mark512 = await transparentMark(markSrc, 512);
await mark512.clone().toFile(join(publicDir, "logo-mark.png"));
await mark512.clone().toFile(join(publicDir, "logo.png"));
await (await transparentMark(markSrc, 180)).toFile(join(publicDir, "apple-touch-icon.png"));
await (await transparentMark(markSrc, 32)).toFile(join(publicDir, "favicon.png"));
await copyFile(join(publicDir, "favicon.png"), join(publicDir, "favicon-32.png"));

const ogBase = sharp({
  create: {
    width: 1200,
    height: 630,
    channels: 4,
    background: { r: 2, g: 6, b: 23, alpha: 1 },
  },
});
const logoOg = await (await transparentMark(markSrc, 420)).png().toBuffer();
await ogBase.composite([{ input: logoOg, gravity: "center" }]).png().toFile(join(publicDir, "og.png"));

const pixRaw = await readFile(join(brandDir, "pix.svg"), "utf8");
const pixSvg = pixRaw.replace("<path ", '<path fill="#32BCAD" ');

const gatewaySvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="8" y="20" width="48" height="32" rx="6" fill="none" stroke="#00CFFF" stroke-width="3"/>
  <rect x="8" y="28" width="48" height="8" fill="#0A4FFF"/>
  <circle cx="18" cy="44" r="3.2" fill="#00CFFF"/>
  <rect x="26" y="41.5" width="16" height="5" rx="1.5" fill="#7DD8FF"/>
  <path d="M16 16h32l6 6H10z" fill="#0A4FFF"/>
</svg>`;

await sharp(Buffer.from(pixSvg)).resize(128, 128).png().toFile(join(techDir, "pix.png"));
await sharp(Buffer.from(gatewaySvg)).resize(128, 128).png().toFile(join(techDir, "gateway.png"));

console.log("generated transparent logo, favicons, og, pix and gateway icons");
