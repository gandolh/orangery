import { z } from "zod";

export const PUSH_ENDPOINT_MAX_LENGTH = 2048;

/** Devices kept per owner; saving one more drops the oldest. */
export const PUSH_SUBSCRIPTIONS_PER_USER = 5;

const IPV4_HOST = /^\d{1,3}(\.\d{1,3}){3}$/;

/** A push service's endpoint: https, a public host name, no credentials. */
export function isPushEndpoint(value: string): boolean {
  if (value.length > PUSH_ENDPOINT_MAX_LENGTH || !URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") return false;
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  if (host.startsWith("[") || IPV4_HOST.test(host) || !host.includes(".")) return false;
  return (
    host !== "localhost" && !host.endsWith(".localhost") && !host.endsWith(".local") && !host.endsWith(".internal")
  );
}

const endpointSchema = z
  .string({ error: "a push subscription needs an endpoint" })
  .refine(isPushEndpoint, { message: "must be a push service's https URL" });

const base64url = /^[A-Za-z0-9_-]+={0,2}$/;
const keysSchema = z.object(
  {
    p256dh: z
      .string()
      .regex(base64url, { message: "must be base64url" })
      .refine((value) => value.replace(/=+$/, "").length === 87, { message: "must be a 65-byte P-256 key" }),
    auth: z
      .string()
      .regex(base64url, { message: "must be base64url" })
      .refine((value) => value.replace(/=+$/, "").length >= 22 && value.length <= 64, {
        message: "must be 16 bytes or more",
      }),
  },
  { error: "a push subscription needs keys.p256dh and keys.auth" },
);

/** `GET /api/push/key`: the server's public VAPID key, for the browser's subscription. */
export const pushKeySchema = z.object({ publicKey: z.string().min(1) });

/** `PUT /api/push/subscriptions`: a browser's subscription, as `PushSubscription.toJSON()` gives it. */
export const pushSubscriptionInputSchema = z.object({
  endpoint: endpointSchema,
  expirationTime: z.number().nullable().optional(),
  keys: keysSchema,
});

/** `DELETE /api/push/subscriptions`: the subscription to forget. */
export const pushSubscriptionDeleteSchema = z.object({ endpoint: endpointSchema });

/** `POST /api/push/test`: how many of the owner's devices the test reached. */
export const pushTestResultSchema = z.object({ sent: z.number().int().min(0) });

/** What a push carries; the service worker shows it and opens `url` on a tap. */
export const pushPayloadSchema = z.object({
  title: z.string().min(1),
  body: z.string(),
  url: z.string().startsWith("/"),
  tag: z.string().min(1),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;
export type PushTestResult = z.infer<typeof pushTestResultSchema>;
export type PushPayload = z.infer<typeof pushPayloadSchema>;

/** The hour the evening reminder goes out, on Bucharest's wall clock. */
export const REMINDER_AT_MINUTES = 20 * 60;

const LITRES_LEFT = ["", "Half a litre", "A litre", "One and a half litres", "Two litres"] as const;

/** The evening reminder's words for the bottles still to drink today (1 to 4). */
export function reminderText(left: number): { title: string; body: string } {
  const litres = LITRES_LEFT[left];
  if (!Number.isInteger(left) || left < 1 || litres === undefined) {
    throw new RangeError(`A reminder is for 1 to 4 bottles left, not ${String(left)}.`);
  }
  return {
    title: left === 1 ? "1 bottle left today" : `${String(left)} bottles left today`,
    body: `${litres} to go before midnight.`,
  };
}
