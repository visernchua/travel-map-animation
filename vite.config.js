import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

// One page for each kind of video.
const pages = ["", "year/", "meet/", "life/", "world/", "explorer/"].map((p) => `${p}index.html`);

export default defineConfig({
  plugins: [cloudflare()],
  build: { target: "es2022", chunkSizeWarningLimit: 1200, rolldownOptions: { input: pages } },
});
