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

const mark = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="16" fill="#0b0d12"/>
  <rect x="1.2" y="1.2" width="61.6" height="61.6" rx="14.8" fill="none" stroke="#e4c07a" stroke-width="1.4"/>
  <path d="M20 18.5h8.2v19.2H44.5V46H20V18.5Z" fill="#e4c07a"/>
</svg>`);

await sharp(mark).png().toFile(join(publicDir, "apple-touch-icon.png"));

const og = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#090b10"/>
      <stop offset="1" stop-color="#141821"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#f0d7a0"/>
      <stop offset="1" stop-color="#b8893a"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="980" cy="-40" r="280" fill="#d7b56d" fill-opacity="0.08"/>
  <circle cx="180" cy="680" r="240" fill="#7aa2ff" fill-opacity="0.08"/>
  <rect x="72" y="72" width="64" height="64" rx="16" fill="none" stroke="url(#gold)" stroke-width="2"/>
  <path d="M88 90h16.5v31H138v16.5H88V90Z" fill="url(#gold)"/>
  <text x="154" y="118" fill="#f3efe6" font-family="Georgia, serif" font-size="34" font-weight="700">L. MAX</text>
  <text x="72" y="268" fill="#f3efe6" font-family="Georgia, serif" font-size="54" font-weight="700">Tecnologia com</text>
  <text x="72" y="338" fill="#f3efe6" font-family="Georgia, serif" font-size="54" font-weight="700">precisão institucional.</text>
  <text x="72" y="410" fill="#c8c0b2" font-family="Arial, sans-serif" font-size="28">L. Max Serviços de T.I. LTDA · CNPJ 52.576.997/0001-26</text>
  <text x="72" y="540" fill="#e4c07a" font-family="Arial, sans-serif" font-size="22" letter-spacing="3">SOFTWARE · INTEGRAÇÕES · CLOUD</text>
</svg>`);

await sharp(og).png().toFile(join(publicDir, "og.png"));
console.log("generated apple-touch-icon.png and og.png");
