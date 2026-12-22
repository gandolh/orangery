import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function devProxy(env: Record<string, string>): Record<string, ProxyOptions> {
  const publicOrigin = env.PUBLIC_ORIGIN || "http://localhost:5183";
  return {
    "/orangery-api": {
      target: `http://127.0.0.1:${env.PORT || 8816}`,
      rewrite: (url) => url.replace(/^\/orangery-api/, ""),
      configure: (proxy) => {
        proxy.on("proxyReq", (proxyReq, req) => {
          const { origin, host } = req.headers;
          if (typeof origin === "string" && typeof host === "string" && origin === `http://${host}`) {
            proxyReq.setHeader("origin", publicOrigin);
          }
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, REPO_ROOT, "");
  const rawBase = process.env.ORANGERY_BASE ?? env.ORANGERY_BASE ?? "/orangery/";
  const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          // ui-sdk in a chunk of its own keeps its cost visible on every build (the trial measures it).
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: "ui-sdk", test: /node_modules[\\/]@ui-sdk[\\/]/ },
              { name: "zod", test: /node_modules[\\/]zod[\\/]/ },
            ],
          },
        },
      },
    },
    server: { port: 5183, strictPort: true, proxy: devProxy(env) },
    // Without cors: its "Vary: Origin", which the real host doesn't send, hides the scripts the service worker kept.
    preview: { port: 4183, strictPort: true, cors: false, proxy: devProxy(env) },
  };
});
