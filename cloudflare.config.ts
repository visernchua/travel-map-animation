import { bindings, defineConfig } from "cf/config";
import { countVisits } from "./tools/settings.mjs";

// The app is static files only: everything, including the video export, runs in the visitor's browser.
// Turning on COUNT_VISITS adds one small program, for /count, and a database that holds its daily totals.
export default defineConfig({
  worker: {
    // The address of your site. Changing it makes a second site; the first one stays until you delete it.
    name: "travel-map-animation",
    compatibilityDate: "2026-12-17",
    ...(countVisits && {
      entrypoint: "worker/count.js",
      env: { COUNTS: bindings.d1({ name: "travel-map-animation-counts" }) },
      observability: { enabled: false }, // no request logs: they would hold visitors' details
    }),
  },
});
