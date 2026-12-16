import { expect, type Page } from "@playwright/test";

/** The owner the e2e run seeds into its scratch database. */
export const USERNAME = "gardener";

function setting(name: "E2E_DATA_DIR" | "E2E_PASSWORD"): string {
  const value = process.env[name];
  if (value === undefined || value === "")
    throw new Error(`${name} is unset: run the tests through playwright.config.ts.`);
  return value;
}

/** The scratch data folder this run's API writes to. */
export function dataDir(): string {
  return setting("E2E_DATA_DIR");
}

/** Signs in on the login page with the seeded owner and waits for Today. */
export async function signIn(page: Page): Promise<void> {
  await page.goto("login");
  await page.getByLabel("Username").fill(USERNAME);
  await page.getByLabel("Password", { exact: true }).fill(setting("E2E_PASSWORD"));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
}
