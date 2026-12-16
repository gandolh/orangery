import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { parseTrustedProxies, wardClientOptionsFromEnv, type WardClientOptions } from "../vendor/ward/ward-auth.js";

const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

const DEFAULT_DATA_DIR = "./data";

/** Where the browser reaches the API. Caddy strips it in production, and the server strips it too. */
export const API_PREFIX = "/orangery-api";

export const AUTH_ROUTE_PREFIX = "/auth";

export const WARD_CALLBACK_PATH = `${AUTH_ROUTE_PREFIX}/ward/callback`;

export interface Config {
  host: string;
  port: number;
  dataDir: string;
  publicOrigin: string;
  apiPrefix: string;
  webBase: string;
  ward: WardClientOptions | undefined;
  trustedProxies: string[];
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  HOST: optional(z.string()).transform((value) => value ?? "127.0.0.1"),
  PORT: optional(
    z.coerce
      .number<string>({ message: "PORT must be a port number (1-65535)." })
      .int({ message: "PORT must be a port number (1-65535)." })
      .min(1, { message: "PORT must be a port number (1-65535)." })
      .max(65535, { message: "PORT must be a port number (1-65535)." }),
  ).transform((value) => value ?? 8816),
  DATA_DIR: optional(z.string()).transform((value) => value ?? DEFAULT_DATA_DIR),
  PUBLIC_ORIGIN: optional(
    z.string().refine((value) => URL.canParse(value) && new URL(value).origin === value, {
      message: "PUBLIC_ORIGIN must be a bare origin such as https://example.com: no path and no trailing slash.",
    }),
  ).transform((value) => value ?? "http://localhost:5183"),
  ORANGERY_BASE: optional(
    z.string().regex(/^\/([^\s?#]*\/)?$/, {
      message: "ORANGERY_BASE must be a path such as /orangery/: a leading and a trailing slash.",
    }),
  ).transform((value) => value ?? "/orangery/"),
});

function describe(issue: z.core.$ZodIssue): string {
  const key = String(issue.path[0] ?? "");
  return issue.message.startsWith(key) ? issue.message : `${key}: ${issue.message}`;
}

function wardSettings(env: NodeJS.ProcessEnv, problems: string[]): WardClientOptions | undefined {
  let ward: WardClientOptions | undefined;
  try {
    ward = wardClientOptionsFromEnv(env);
  } catch (error) {
    problems.push(
      `${error instanceof Error ? error.message : String(error)}. Set all of them, or leave WARD_OIDC_ISSUER empty for local accounts only.`,
    );
    return undefined;
  }
  if (ward === undefined) return ward;
  const expected = `${API_PREFIX}${WARD_CALLBACK_PATH}`;
  if (!URL.canParse(ward.redirectUri) || new URL(ward.redirectUri).pathname !== expected) {
    problems.push(
      `WARD_OIDC_REDIRECT_URI must be the callback as the browser reaches it: the app's origin, then ${expected}.`,
    );
  }
  return ward;
}

function trustedProxies(value: string, problems: string[]): string[] {
  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
  try {
    parseTrustedProxies(entries);
  } catch (error) {
    problems.push(`AUTH_TRUSTED_PROXIES: ${error instanceof Error ? error.message : String(error)}.`);
  }
  return entries;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  const problems = parsed.success ? [] : parsed.error.issues.map(describe);
  const ward = wardSettings(env, problems);
  const proxies = trustedProxies(env.AUTH_TRUSTED_PROXIES ?? "", problems);
  if (!parsed.success || problems.length > 0) {
    throw new ConfigError(problems.join("\n"));
  }
  const values = parsed.data;
  return {
    host: values.HOST,
    port: values.PORT,
    dataDir: values.DATA_DIR,
    publicOrigin: values.PUBLIC_ORIGIN,
    apiPrefix: API_PREFIX,
    webBase: values.ORANGERY_BASE,
    ward,
    trustedProxies: proxies,
  };
}

export function loadEnvFile(): string | undefined {
  const path = `${REPO_ROOT}.env`;
  try {
    process.loadEnvFile(path);
    return path;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return undefined;
  }
}

export function resolveDataDir(configured: string): string {
  return isAbsolute(configured) ? configured : resolve(REPO_ROOT, configured);
}

export interface SeedConfig {
  username: string;
  password: string;
  dataDir: string;
}

export function loadSeedConfig(env: NodeJS.ProcessEnv = process.env): SeedConfig {
  return {
    username: env.SEED_USERNAME?.trim() ?? "",
    password: env.SEED_PASSWORD ?? "",
    dataDir: resolveDataDir(env.DATA_DIR || DEFAULT_DATA_DIR),
  };
}
