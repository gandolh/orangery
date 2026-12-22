import { z } from "zod";

/** The codes an API error carries, beside the HTTP status each answers with on the server. */
export const ERROR_CODES = [
  "validation",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "day_closed",
  "older_count",
  "already_owned",
  "not_enough_coins",
  "not_owned",
  "rate_limited",
  "internal",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** The body of every error the app's own routes send. The auth routes answer ward-auth's `{ error: "<code>" }`. */
export const errorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;
