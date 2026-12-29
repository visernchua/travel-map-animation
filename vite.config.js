import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { countVisits } from "./tools/settings.mjs";

// One page for each kind of video.
const pages = ["", "door/", "trek/", "year/", "meet/", "homecoming/", "life/", "world/", "explorer/", "marathons/", "malaysia/"].map((p) => `${p}index.html`);

export default defineConfig({
  plugins: [cloudflare()],
  define: { __COUNT_VISITS__: countVisits },
  build: { target: "es2022", chunkSizeWarningLimit: 1200 },
  environments: { client: { build: { rolldownOptions: { input: pages } } } },
});
