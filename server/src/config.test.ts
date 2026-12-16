import { isAbsolute, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig, loadSeedConfig, resolveDataDir } from "./config.js";

function problems(env: NodeJS.ProcessEnv): string {
  try {
    loadConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return (error as ConfigError).message;
  }
  throw new Error("expected loadConfig to throw");
}

describe("loadConfig", () => {
  it("defaults every setting", () => {
    expect(loadConfig({})).toEqual({
      host: "127.0.0.1",
      port: 8816,
      dataDir: "./data",
      publicOrigin: "http://localhost:5183",
      apiPrefix: "/orangery-api",
      webBase: "/orangery/",
      ward: undefined,
      trustedProxies: [],
    });
  });

  it("reads the overrides, and treats an empty value as unset", () => {
    const config = loadConfig({ HOST: "0.0.0.0", PORT: "8800", DATA_DIR: "/data", ORANGERY_BASE: "" });
    expect(config).toMatchObject({ host: "0.0.0.0", port: 8800, dataDir: "/data", webBase: "/orangery/" });
    expect(loadConfig({ DATA_DIR: "" }).dataDir).toBe("./data");
    expect(loadConfig({ PORT: "" }).port).toBe(8816);
    expect(loadConfig({ PUBLIC_ORIGIN: "" }).publicOrigin).toBe("http://localhost:5183");
  });

  it.each(["70000", "0", "8816.5", "eighty"])("names a bad PORT (%s) without echoing it", (port) => {
    const message = problems({ PORT: port });
    expect(message).toContain("PORT must be a port number (1-65535).");
    expect(message).not.toContain(port);
  });

  it("names every key at fault", () => {
    const message = problems({ PORT: "70000", ORANGERY_BASE: "/orangery", PUBLIC_ORIGIN: "https://example.com/" });
    expect(message).toContain("PORT");
    expect(message).toContain("ORANGERY_BASE");
    expect(message).toContain("PUBLIC_ORIGIN");
  });

  describe("Sign in with Ward", () => {
    const WARD = {
      WARD_OIDC_ISSUER: "http://localhost:8792/ward-api/oidc",
      WARD_OIDC_CLIENT_ID: "orangery",
      WARD_OIDC_CLIENT_KEY: "not-a-real-key",
      WARD_OIDC_REDIRECT_URI: "http://localhost:5183/orangery-api/auth/ward/callback",
      WARD_OIDC_POST_LOGOUT_REDIRECT_URI: "http://localhost:5183/orangery/",
    };

    it("is on with the five settings", () => {
      expect(loadConfig(WARD).ward).toEqual({
        issuer: "http://localhost:8792/ward-api/oidc",
        clientId: "orangery",
        clientKey: "not-a-real-key",
        redirectUri: "http://localhost:5183/orangery-api/auth/ward/callback",
        postLogoutRedirectUri: "http://localhost:5183/orangery/",
      });
    });

    it("is off with WARD_OIDC_ISSUER empty, whatever else is set", () => {
      expect(loadConfig({ ...WARD, WARD_OIDC_ISSUER: "" }).ward).toBeUndefined();
    });

    it("names what is missing when the issuer is set, and never repeats the key", () => {
      const message = problems({ ...WARD, WARD_OIDC_CLIENT_ID: "", WARD_OIDC_REDIRECT_URI: "" });
      expect(message).toContain("WARD_OIDC_CLIENT_ID");
      expect(message).toContain("WARD_OIDC_REDIRECT_URI");
      expect(message).not.toContain("not-a-real-key");
    });

    it("wants the callback under /orangery-api", () => {
      const elsewhere = problems({
        ...WARD,
        WARD_OIDC_REDIRECT_URI: "http://localhost:5183/orangery/auth/ward/callback",
      });
      expect(elsewhere).toContain("WARD_OIDC_REDIRECT_URI");
      expect(elsewhere).toContain("/orangery-api/auth/ward/callback");
    });
  });

  describe("AUTH_TRUSTED_PROXIES", () => {
    it("reads a comma-separated list of addresses and ranges", () => {
      expect(loadConfig({ AUTH_TRUSTED_PROXIES: " 172.16.0.0/12, 10.0.0.2 ,fd00::/8," }).trustedProxies).toEqual([
        "172.16.0.0/12",
        "10.0.0.2",
        "fd00::/8",
      ]);
    });

    it.each(["0.0.0.0/0", "172.19.0.3/16", "caddy"])("refuses %s", (value) => {
      expect(problems({ AUTH_TRUSTED_PROXIES: value })).toContain("AUTH_TRUSTED_PROXIES");
    });
  });
});

describe("resolveDataDir", () => {
  it("keeps an absolute path and resolves a relative one against the repo root", () => {
    expect(resolveDataDir("/srv/orangery/data")).toBe("/srv/orangery/data");
    const relative = resolveDataDir("./data");
    expect(isAbsolute(relative)).toBe(true);
    expect(relative).toBe(resolve(relative, "..", "data"));
    expect(relative.endsWith("/data")).toBe(true);
  });
});

describe("loadSeedConfig", () => {
  it("trims the name, keeps the password as typed and defaults the data folder", () => {
    expect(loadSeedConfig({ SEED_USERNAME: "  ana ", SEED_PASSWORD: " pass word " })).toEqual({
      username: "ana",
      password: " pass word ",
      dataDir: resolveDataDir("./data"),
    });
  });

  it("is empty when nothing is set, for the command to ask", () => {
    expect(loadSeedConfig({})).toMatchObject({ username: "", password: "" });
    expect(loadSeedConfig({ DATA_DIR: "/tmp/x" }).dataDir).toBe("/tmp/x");
  });
});
