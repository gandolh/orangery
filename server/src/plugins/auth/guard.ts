import { OWNER_HEADER } from "@orangery/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { sameOrigin, type AuthContext } from "../../../vendor/ward/ward-auth.js";
import { ApiError } from "../../lib/api-error.js";
import { sendError } from "../errors.js";

export function currentUserId(request: FastifyRequest): string {
  const auth: AuthContext | null = request.auth;
  if (auth === null) throw new ApiError("unauthorized", "Sign in to carry on.");
  return auth.user.id;
}

const SAFE_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

export function crossOriginWrite(request: FastifyRequest, publicOrigin: string): boolean {
  return !SAFE_METHODS.has(request.method) && !sameOrigin(request, publicOrigin);
}

/** Whether the page that sent this is drawn for somebody other than the session's user. */
function fromAnotherPage(request: FastifyRequest): boolean {
  const auth: AuthContext | null = request.auth;
  const named = request.headers[OWNER_HEADER];
  if (auth === null || named === undefined) return false;
  try {
    return decodeURIComponent(String(named)) !== auth.user.username;
  } catch {
    return true; // Not percent-encoding, so it is nobody's name.
  }
}

export interface PageGuardOptions {
  publicOrigin: string;
  authRoutePrefix: string;
}

/**
 * Takes requests from Orangery's own pages, and from those of the person who is signed in. The auth routes have checks of
 * their own, and they are how a page finds out who that is.
 */
export function registerPageGuard(app: FastifyInstance, { publicOrigin, authRoutePrefix }: PageGuardOptions): void {
  app.addHook("onRequest", async (request, reply) => {
    if ((request.routeOptions.url ?? "").startsWith(`${authRoutePrefix}/`)) return;
    if (crossOriginWrite(request, publicOrigin)) {
      request.log.warn({ method: request.method, url: request.url }, "cross-origin write refused");
      return sendError(reply, "forbidden", "Orangery only accepts changes from its own pages.");
    }
    if (fromAnotherPage(request)) {
      return sendError(reply, "other_account", "Somebody else is signed in in this browser.");
    }
  });
}
