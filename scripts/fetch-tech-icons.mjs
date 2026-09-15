import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const out = join(process.cwd(), "public", "tech");
await mkdir(out, { recursive: true });

async function rasterize(svg, file) {
  await sharp(Buffer.from(svg), { density: 384 })
    .resize(128, 128, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(out, `${file}.png`));
  console.log("saved", file);
}

async function fromJsdelivr(slug, file, color) {
  const url = `https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/${slug}.svg`;
  const res = await fetch(url);
  if (!res.ok) {
    console.log("FAIL", slug, res.status);
    return false;
  }
  const svg = (await res.text())
    .replace(/fill="#000000"/gi, `fill="${color}"`)
    .replace(/fill="#000"/gi, `fill="${color}"`)
    .replace("<svg ", `<svg fill="${color}" `);
  await rasterize(svg, file);
  return true;
}

const icons = [
  ["typescript", "typescript", "#3178C6"],
  ["react", "react", "#61DAFB"],
  ["nextdotjs", "nextjs", "#FFFFFF"],
  ["nodedotjs", "nodejs", "#339933"],
  ["express", "express", "#FFFFFF"],
  ["dotnet", "dotnet", "#512BD4"],
  ["postgresql", "postgresql", "#4169E1"],
  ["drizzle", "drizzle", "#C5F74F"],
  ["redis", "redis", "#FF4438"],
  ["openapiinitiative", "openapi", "#6BA539"],
  ["vite", "vite", "#646CFF"],
  ["pwa", "pwa", "#5A0FC8"],
  ["socketdotio", "websocket", "#FFFFFF"],
  ["docker", "docker", "#2496ED"],
  ["render", "render", "#46E3B7"],
  ["cloudflare", "cloudflare", "#F38020"],
  ["mercadopago", "mercadopago", "#00B1EA"],
  ["twilio", "twilio", "#F22F46"],
  ["windows", "windows", "#0078D6"],
];

for (const [slug, file, color] of icons) {
  await fromJsdelivr(slug, file, color);
}
