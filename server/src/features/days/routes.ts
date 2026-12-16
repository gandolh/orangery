import { daySchema, dayWriteResultSchema, dayWriteSchema, todaySchema } from "@orangery/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import type { Db } from "../../db/open.js";
import { currentUserId } from "../../plugins/auth/guard.js";
import { todayFor, writeDay, type TodayStores } from "./today.js";

export interface DayRoutesOptions {
  db: Db;
  stores: TodayStores;
  now: () => Date;
}

export const dayRoutes: FastifyPluginAsyncZod<DayRoutesOptions> = async (app, { db, stores, now }) => {
  app.get("/api/today", { schema: { response: { 200: todaySchema } } }, (request) =>
    db.transaction(() => todayFor(stores, currentUserId(request), now()))(),
  );

  app.put(
    "/api/days/:day",
    {
      schema: {
        params: z.object({ day: daySchema }),
        body: dayWriteSchema,
        response: { 200: dayWriteResultSchema },
      },
    },
    (request) =>
      db.transaction(() => writeDay(stores, currentUserId(request), request.params.day, request.body.bottles, now()))(),
  );
};
