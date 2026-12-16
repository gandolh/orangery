import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  workspaces: {
    ".": { entry: ["scripts/*.mjs"] },
    // The browser tests start the API from this entry (web/playwright.config.ts), which knip can't follow.
    server: { entry: ["src/testing/browserServer.ts"] },
    web: { entry: ["public/sw.js"] },
  },
};
