import { dayOf, plantChoiceSchema, plantsSchema } from "@orangery/shared";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { Db } from "../../db/open.js";
import type { OwnerStore } from "../../domain/owners.js";
import { currentUserId } from "../../plugins/auth/guard.js";
import { buyPlant, plantsFor, putOnSill, type GardenStores } from "./garden.js";

export interface PlantRoutesOptions {
  db: Db;
  owners: OwnerStore;
  stores: GardenStores;
  now: () => Date;
}

export const plantRoutes: FastifyPluginAsyncZod<PlantRoutesOptions> = async (app, { db, owners, stores, now }) => {
  /** The owner's row, written on the first visit to any page, so the shelf has its mint. */
  function ownerOf(userId: string, at: Date): string {
    owners.firstDay(userId, dayOf(at), at.toISOString());
    return userId;
  }

  app.get("/api/plants", { schema: { response: { 200: plantsSchema } } }, (request) =>
    plantsFor(stores, ownerOf(currentUserId(request), now())),
  );

  app.post(
    "/api/plants",
    { schema: { body: plantChoiceSchema, response: { 201: plantsSchema } } },
    async (request, reply) => {
      const at = now();
      const answer = db.transaction(() => {
        const userId = ownerOf(currentUserId(request), at);
        buyPlant(stores, userId, request.body.plant, at.toISOString());
        return plantsFor(stores, userId);
      })();
      return reply.code(201).send(answer);
    },
  );

  app.put("/api/sill", { schema: { body: plantChoiceSchema, response: { 200: plantsSchema } } }, (request) =>
    db.transaction(() => {
      const userId = ownerOf(currentUserId(request), now());
      putOnSill(stores.plants, userId, request.body.plant);
      return plantsFor(stores, userId);
    })(),
  );
};
