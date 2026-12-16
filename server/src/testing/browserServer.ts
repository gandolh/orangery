import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { z } from "zod";
import { buildApp } from "../app.js";
import { loadConfig, resolveDataDir } from "../config.js";

/**
 * The API for the browser tests: the real app, on a clock the tests set through `PUT /testing/clock` so the server
 * and the page can cross midnight together. Never the production entry; `server.ts` is.
 */
let shift = 0;
const config = loadConfig();
const app = await buildApp(
  { ...config, dataDir: resolveDataDir(config.dataDir) },
  { now: () => new Date(Date.now() + shift) },
);

app
  .withTypeProvider<ZodTypeProvider>()
  .put(
    "/testing/clock",
    { schema: { body: z.object({ now: z.iso.datetime({ offset: true }) }) } },
    (request, reply) => {
      shift = Date.parse(request.body.now) - Date.now();
      return reply.code(204).send();
    },
  );

await app.listen({ host: config.host, port: config.port });
