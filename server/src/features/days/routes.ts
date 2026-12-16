import { daySchema, dayWriteResultSchema, dayWriteSchema, todaySchema } from "@orangery/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { z } from "zod";
import type { Db } from "../../db/open.js";
import { currentUserId } from "../../plugins/auth/guard.js";
import type { DayStore } from "./store.js";
import { setBottles, todayFor } from "./today.js";

export interface DayRoutesOptions {
  db: Db;
  days: DayStore;
  now: () => Date;
}

export const dayRoutes: FastifyPluginAsyncZod<DayRoutesOptions> = async (app, { db, days, now }) => {
  app.get("/api/today", { schema: { response: { 200: todaySchema } } }, (request) =>
    todayFor(days, currentUserId(request), now()),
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
    (request) => {
      const userId = currentUserId(request);
      const at = now();
      return db.transaction(() => {
        setBottles(days, userId, request.params.day, request.body.bottles, at);
        return { today: todayFor(days, userId, at) };
      })();
    },
  );
};
