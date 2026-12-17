import { houseStyle } from "./vendor/house-style/eslint.config.js";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web: "web/src",
    tailwind: { css: "web/src/styles/index.css", order: true },
    server: "server/src",
    scripts: ["scripts"],
    console: ["server/src/server.ts", "server/src/seed.ts", "server/src/vapid-keys.ts"],
    // design/art/anidoodle holds anidoodle films, built in an anidoodle checkout by design/art/redraw.sh.
    ignores: ["data/**", "design/art/anidoodle/**"],
    playwright: ["web/e2e/**/*.ts"],
    assertFunctionNames: ["expect", "expectTypeOf"],
  }),
  {
    name: "orangery/ui-sdk-only-in-wrappers",
    files: ["web/src/**/*.{ts,tsx}"],
    ignores: ["web/src/components/ui/**", "web/src/agent/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [{ group: ["@ui-sdk/*"], message: "Import ui-sdk only in a wrapper under web/src/components/ui." }],
        },
      ],
    },
  },
  {
    files: ["web/public/sw.js"],
    languageOptions: {
      sourceType: "script",
      globals: { self: "readonly", URL: "readonly", caches: "readonly", fetch: "readonly", Response: "readonly" },
    },
  },
];
