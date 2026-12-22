import { expect, type Page } from "@playwright/test";

/** The owner the e2e run seeds into its scratch database. */
export const USERNAME = "gardener";

/** Where `vite preview` serves the built page, beside the dev server the other specs use. */
export const BUILT_PORT = Number(process.env.E2E_BUILT_PORT ?? 5185);

function setting(name: "E2E_PASSWORD"): string {
  const value = process.env[name];
  if (value === undefined || value === "")
    throw new Error(`${name} is unset: run the tests through playwright.config.ts.`);
  return value;
}

/** Signs in on the login page with the seeded owner and waits for Today. */
export async function signIn(page: Page): Promise<void> {
  await page.goto("login");
  await page.getByLabel("Username").fill(USERNAME);
  await page.getByLabel("Password", { exact: true }).fill(setting("E2E_PASSWORD"));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("link", { name: "Account" })).toBeVisible();
}

/** Sets the API's clock (an ISO instant), so the server and a page on a fake clock agree on the day. */
export async function setServerClock(page: Page, instant: string): Promise<void> {
  const response = await page.request.put(new URL("/orangery-api/testing/clock", page.url()).href, {
    data: { now: instant },
  });
  expect(response.status()).toBe(204);
}

/** Puts the API's clock back to the real time. */
export async function resetServerClock(page: Page): Promise<void> {
  await setServerClock(page, new Date().toISOString());
}

export interface History {
  firstDay: string;
  /** Each day's bottles; a full one is credited to the mint. */
  days: { day: string; bottles: number }[];
}

/** Starts the owner again from `firstDay` with only the mint and the days given, past the page. */
export async function layHistory(page: Page, history: History): Promise<void> {
  const response = await page.request.put(new URL("/orangery-api/testing/history", page.url()).href, {
    data: history,
  });
  expect(response.status()).toBe(204);
}

/** The owner as the other specs expect: a first day long before theirs, and no days. */
export async function clearHistory(page: Page): Promise<void> {
  await layHistory(page, { firstDay: "2027-01-01", days: [] });
}
