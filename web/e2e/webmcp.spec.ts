import { expect, test } from "@playwright/test";
import { signIn, USERNAME } from "./scratch";

interface Tool {
  name: string;
  execute: (input: object) => Promise<unknown>;
}

interface SnapshotEntry {
  component: string;
  label?: string;
  actions: readonly string[];
}

declare global {
  interface Window {
    offeredTools: Tool[];
  }
}

test.beforeEach(async ({ page }) => {
  // Stands in for a browser that supports WebMCP: whatever the page registers is kept for the test to call.
  await page.addInitScript(() => {
    window.offeredTools = [];
    Object.defineProperty(document, "modelContext", {
      value: {
        registerTool: (tool: Tool) => {
          window.offeredTools.push(tool);
          return Promise.resolve();
        },
      },
    });
  });
});

test("the page offers snapshot, act and query to the browser's agent", async ({ page }) => {
  await page.goto("");
  const names = await page.evaluate(() => window.offeredTools.map((tool) => tool.name));
  expect(names.toSorted()).toEqual(["act", "query", "snapshot"]);
});

test("the browser's agent reads the account page and cannot sign out", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByText(USERNAME, { exact: true })).toBeVisible();

  const snapshot = (await page.evaluate(async () => {
    const tool = window.offeredTools.find((each) => each.name === "snapshot");
    return tool?.execute({});
  })) as SnapshotEntry[];
  const signOut = snapshot.find((entry) => entry.label === "Sign out");
  expect(signOut).toMatchObject({ component: "button", actions: ["press"] });

  const result = await page.evaluate(async () => {
    const tool = window.offeredTools.find((each) => each.name === "act");
    return tool?.execute({ steps: [{ ref: "Sign out", action: "press" }] });
  });
  expect(result).toMatchObject({ ok: false, error: { message: expect.stringContaining("refused press") } });
  await page.reload();
  await expect(page.getByText(USERNAME, { exact: true })).toBeVisible();
});
