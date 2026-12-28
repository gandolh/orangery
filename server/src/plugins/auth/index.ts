import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { createWardClient, wardAuth } from "../../../vendor/ward/ward-auth.js";
import { AUTH_ROUTE_PREFIX, type Config } from "../../config.js";
import type { Db } from "../../db/open.js";
import { USER_ROLE, openAccounts } from "./accounts.js";
import { registerPageGuard } from "./guard.js";

export interface AuthOptions {
  config: Config;
  db: Db;
}

export const SESSION_COOKIE = "orangery_session";

export const PUBLIC_ROUTES: readonly string[] = ["GET /api/health"];

const signIn: FastifyPluginAsync<AuthOptions> = async (app, { config, db }) => {
  const accounts = openAccounts(db);
  const ward = config.ward && (await createWardClient(config.ward));
  if (ward === undefined) {
    app.log.info("WARD_OIDC_ISSUER is not set: local accounts only, no Sign in with Ward.");
  } else if (new URL(ward.redirectUri).origin !== config.publicOrigin) {
    app.log.warn(
      `WARD_OIDC_REDIRECT_URI is not on PUBLIC_ORIGIN (${config.publicOrigin}): Sign in with Ward will not work.`,
    );
  }

  await app.register(wardAuth, {
    accounts,
    cookieName: SESSION_COOKIE,
    cookiePath: config.apiPrefix,
    publicOrigin: config.publicOrigin,
    routePrefix: AUTH_ROUTE_PREFIX,
    publicRoutes: PUBLIC_ROUTES,
    trustedProxies: config.trustedProxies,
    // A browser keeps the counts that wait under the person's name, and each request names its person. A page that lets
    // people change their name has to move those counts first.
    allowRename: false,
    ...(ward && {
      ward: {
        client: ward,
        loginPath: `${config.webBase}login`,
        settingsPath: `${config.webBase}account`,
        afterSignInPath: config.webBase,
        roleFor: () => USER_ROLE,
      },
    }),
  });
  registerPageGuard(app, { publicOrigin: config.publicOrigin, authRoutePrefix: AUTH_ROUTE_PREFIX });
};

export const auth = fp(signIn, { name: "auth" });
