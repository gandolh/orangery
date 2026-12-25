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
  "other_account",
  "rate_limited",
  "internal",
] as const;

/**
 * The header in which a page names the person it is drawn for, percent-encoded. When the session is somebody else's, the
 * server answers `other_account` and does nothing. A request without it goes by the session alone.
 */
export const OWNER_HEADER = "x-orangery-owner";

export type ErrorCode = (typeof ERROR_CODES)[number];

/** The body of every error the app's own routes send. The auth routes answer ward-auth's `{ error: "<code>" }`. */
export const errorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;
