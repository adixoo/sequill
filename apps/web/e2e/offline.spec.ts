import { expect, test } from "@playwright/test";
import { createSample, expectDatabaseOpen } from "./helpers";

test("the editor loads and keeps its data with no network after the first visit", async ({
  page,
  context,
}) => {
  await page.goto("/");
  // Wait until the service worker has installed (precached everything) and controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await createSample(page);

  await context.setOffline(true);
  await page.reload();
  await expectDatabaseOpen(page);
  await expect(page.getByRole("navigation", { name: "Database" })).toContainText("customers");
});
