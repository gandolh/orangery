import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";
import { BUILT_PORT, NEIGHBOUR, USERNAME } from "./e2e/scratch";

const WEB_PORT = Number(process.env.E2E_PORT ?? 5184);
const API_PORT = Number(process.env.E2E_API_PORT ?? 8817);
const BASE = "/orangery/";
const ORIGIN = `http://localhost:${WEB_PORT}`;

// Each run gets a scratch database and a throwaway password, set once by the runner; its workers inherit them.
process.env.E2E_DATA_DIR ??= mkdtempSync(join(tmpdir(), "orangery-e2e-"));
process.env.E2E_PASSWORD ??= randomBytes(18).toString("base64url");
const BUILT_DIR = join(process.env.E2E_DATA_DIR, "web");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  // One at a time: the specs share the test API's clock and the one owner's history.
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `${ORIGIN}${BASE}`,
    locale: "en-GB",
    timezoneId: "Europe/Bucharest",
    viewport: { width: 412, height: 915 },
    trace: "off",
  },
  webServer: [
    {
      name: "api",
      cwd: "..",
      command: `npx tsc -b shared && npx tsx server/src/seed.ts && SEED_USERNAME=${NEIGHBOUR} npx tsx server/src/seed.ts && npx tsx server/src/testing/browserServer.ts`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: {
        PORT: String(API_PORT),
        PUBLIC_ORIGIN: ORIGIN,
        DATA_DIR: process.env.E2E_DATA_DIR,
        SEED_USERNAME: USERNAME,
        SEED_PASSWORD: process.env.E2E_PASSWORD,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      name: "web",
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: `${ORIGIN}${BASE}`,
      env: { PORT: String(API_PORT), PUBLIC_ORIGIN: ORIGIN },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Only a built page has the service worker that opens it without a network.
      name: "built",
      command: `npx vite build --outDir "${BUILT_DIR}" --emptyOutDir && npx vite preview --outDir "${BUILT_DIR}" --port ${BUILT_PORT}`,
      url: `http://localhost:${BUILT_PORT}${BASE}`,
      env: { PORT: String(API_PORT), PUBLIC_ORIGIN: ORIGIN },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
