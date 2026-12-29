import { defineConfig } from "cf/config";

// The app is static files only: everything, including the video export, runs in the visitor's browser.
export default defineConfig({
  worker: {
    // The address of your site. Changing it makes a second site; the first one stays until you delete it.
    name: "travel-map-animation",
    compatibilityDate: "2026-12-17",
  },
});
