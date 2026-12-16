import { bottlesSchema, daySchema, isFull } from "@orangery/shared";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { z } from "zod";
import { buildApp } from "../app.js";
import { loadConfig, resolveDataDir } from "../config.js";
import { databasePath, openDb } from "../db/open.js";
import type { SendPush } from "../features/push/index.js";
import { currentUserId } from "../plugins/auth/guard.js";
import { vapidEnv } from "./vapid.js";

/**
 * The API for the browser tests: the real app, on a clock the tests set through `PUT /testing/clock` so the server
 * and the page can cross midnight together, and with a history they lay down through `PUT /testing/history`. Its
 * pushes go to a list the tests read through `GET /testing/pushes`, not to a push service, and the evening
 * reminder's tick runs twice a second. Never the production entry; `server.ts` is.
 */
let shift = 0;
// Throwaway keys for each run, so the reminder is on whatever the developer's `.env` holds.
const config = loadConfig({ ...process.env, ...vapidEnv("mailto:browser-tests@example.com") });
const dataDir = resolveDataDir(config.dataDir);

interface SentPush {
  endpoint: string;
  payload: unknown;
  ttlSeconds: number;
}
const sent: SentPush[] = [];
const send: SendPush = async (target, payload, ttlSeconds) => {
  sent.push({ endpoint: target.endpoint, payload: JSON.parse(payload), ttlSeconds });
};

const app = await buildApp(
  { ...config, dataDir },
  { now: () => new Date(Date.now() + shift), push: { send, tickMs: 500 } },
);

const db = openDb(databasePath(dataDir));
app.addHook("onClose", async () => {
  db.close();
});

const historySchema = z.object({
  firstDay: daySchema,
  /** Each day's bottles; a full one is credited to the mint. */
  days: z.array(z.object({ day: daySchema, bottles: bottlesSchema })),
});

/** Starts the signed-in owner again from `firstDay`, with only the mint and the days given. */
const layHistory = db.transaction((userId: string, history: z.infer<typeof historySchema>, at: string) => {
  db.prepare("DELETE FROM owners WHERE user_id = ?").run(userId);
  db.prepare("INSERT INTO owners (user_id, first_day, created_at) VALUES (?, ?, ?)").run(userId, history.firstDay, at);
  const insertDay = db.prepare(
    "INSERT INTO days (user_id, day, bottles, credited_to, changed_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const { day, bottles } of history.days) insertDay.run(userId, day, bottles, isFull(bottles) ? "mint" : null, at);
});

const testing = app.withTypeProvider<ZodTypeProvider>();

testing.put(
  "/testing/clock",
  { schema: { body: z.object({ now: z.iso.datetime({ offset: true }) }) } },
  (request, reply) => {
    shift = Date.parse(request.body.now) - Date.now();
    return reply.code(204).send();
  },
);

testing.put("/testing/history", { schema: { body: historySchema } }, (request, reply) => {
  layHistory(currentUserId(request), request.body, new Date().toISOString());
  return reply.code(204).send();
});

testing.get("/testing/pushes", (_request, reply) => reply.send({ pushes: sent }));

testing.delete("/testing/pushes", (_request, reply) => {
  sent.length = 0;
  return reply.code(204).send();
});

await app.listen({ host: config.host, port: config.port });
