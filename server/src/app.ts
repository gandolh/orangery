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
import { createPushService, createPushSubscriptionStore, pushRoutes, type SendPush } from "./features/push/index.js";
import { startEveningReminder } from "./features/reminder/index.js";
import { stripPrefix } from "./lib/strip-prefix.js";

export interface FeatureContext {
  config: Config;
  db: Db;
  /** The server's clock; tests and the browser tests set their own. */
  now: () => Date;
  push: PushOptions;
}

/** For the browser tests: a sender that keeps pushes instead of sending them, and a faster tick. */
export interface PushOptions {
  send?: SendPush;
  tickMs?: number;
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
  (app, { config, db, now, push: options }) => {
    const subscriptions = createPushSubscriptionStore(db, now);
    const push =
      config.push && createPushService({ vapid: config.push, subscriptions, log: app.log, send: options.send });
    const days = createDayStore(db);
    startEveningReminder(app, {
      db,
      push,
      subscriptions,
      bottlesOn: (userId, day) => days.record(userId, day)?.bottles ?? 0,
      webBase: config.webBase,
      now,
      tickMs: options.tickMs,
    });
    return app.register(pushRoutes, { webBase: config.webBase, push, subscriptions });
  },
];

export type ServerOptions = Pick<
  FastifyServerOptions,
  "logger" | "trustProxy" | "connectionTimeout" | "requestTimeout" | "keepAliveTimeout"
>;

export interface BuildAppOptions {
  server?: ServerOptions;
  now?: () => Date;
  push?: PushOptions;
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

  const ctx: FeatureContext = { config, db, now: options.now ?? (() => new Date()), push: options.push ?? {} };
  for (const feature of FEATURES) await feature(app, ctx);

  return app;
}
