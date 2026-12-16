import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  workspaces: {
    ".": { entry: ["scripts/*.mjs"] },
    web: { entry: ["public/sw.js"] },
  },
};
