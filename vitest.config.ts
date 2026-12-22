import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    pool: "forks",
    execArgv: ["--no-experimental-webstorage"],
    projects: [
      {
        extends: true,
        test: {
          name: "server",
          include: ["server/src/**/*.test.ts"],
          // These build databases and start processes, which takes more than Vitest's 5 seconds on a busy machine.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      { extends: true, test: { name: "web and shared", include: ["{web,shared}/src/**/*.test.{ts,tsx}"] } },
    ],
  },
});
