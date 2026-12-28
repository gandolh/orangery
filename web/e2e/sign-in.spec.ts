import { expect, test } from "@playwright/test";
import { signIn, USERNAME } from "./scratch";

test("signs in with a password and out again", async ({ page }) => {
  await page.goto("");
  await expect(page).toHaveURL(/\/login/);
  // The scratch server has no Ward settings, so the page offers the password alone.
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in with Ward" })).toHaveCount(0);

  await signIn(page);
  await expect(page).not.toHaveURL(/\/login/);

  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByText(USERNAME, { exact: true })).toBeVisible();
  // The address says /login before that page has loaded, and the next one can't be opened until it has.
  const loaded = page.waitForEvent("load");
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login/);
  await loaded;
  await page.goto("account");
  await expect(page).toHaveURL(/\/login/);
});

test("a wrong password is refused without leaving the page", async ({ page }) => {
  await page.goto("login");
  await page.getByLabel("Username").fill(USERNAME);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
