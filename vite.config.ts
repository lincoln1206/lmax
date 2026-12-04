import { defineConfig } from "vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  appType: "mpa",
  build: {
    cssMinify: true,
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        notFound: resolve(root, "404.html"),
        privacy: resolve(root, "politica-de-privacidade/index.html"),
        terms: resolve(root, "termos-de-uso/index.html"),
      },
    },
  },
});
