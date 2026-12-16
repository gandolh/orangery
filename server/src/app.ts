import rateLimit from "@fastify/rate-limit";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Config } from "./config.js";
import { databasePath, openDb, type Db } from "./db/open.js";
import { auth } from "./plugins/auth/index.js";
import { errors } from "./plugins/errors.js";
import { jsonBodyParser } from "./plugins/json-body.js";
import { createOwnerStore } from "./domain/owners.js";
import { createCoinStore } from "./features/coins/index.js";
import { createDayStore, dayRoutes } from "./features/days/index.js";
import { healthRoutes } from "./features/health/index.js";
import { createPlantStore, plantRoutes } from "./features/plants/index.js";
import { stripPrefix } from "./lib/strip-prefix.js";

export interface FeatureContext {
  config: Config;
  db: Db;
  /** The server's clock; tests and the browser tests set their own. */
  now: () => Date;
}

export type Feature = (app: FastifyInstance, ctx: FeatureContext) => PromiseLike<unknown>;

const FEATURES: Feature[] = [
  (app) => app.register(healthRoutes),
  (app, { db, now }) => {
    const owners = createOwnerStore(db);
    const garden = { plants: createPlantStore(db), coins: createCoinStore(db) };
    return app
      .register(dayRoutes, { db, now, stores: { ...garden, owners, days: createDayStore(db) } })
      .register(plantRoutes, { db, now, owners, stores: garden });
  },
];

export type ServerOptions = Pick<
  FastifyServerOptions,
  "logger" | "trustProxy" | "connectionTimeout" | "requestTimeout" | "keepAliveTimeout"
>;

export interface BuildAppOptions {
  server?: ServerOptions;
  now?: () => Date;
}

export async function buildApp(config: Config, options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    ...options.server,
    rewriteUrl: (request) => stripPrefix(request.url ?? "/", config.apiPrefix),
  });

  const db = openDb(databasePath(config.dataDir));
  app.addHook("onClose", async () => {
    db.close();
  });

  await app.register(rateLimit, { global: false });

  await app.register(errors);
  await app.register(jsonBodyParser);
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  await app.register(auth, { config, db });

  const ctx: FeatureContext = { config, db, now: options.now ?? (() => new Date()) };
  for (const feature of FEATURES) await feature(app, ctx);

  return app;
}
