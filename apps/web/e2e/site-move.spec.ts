import { expect, test, type BrowserContext } from "@playwright/test";

const OLD = "https://sequill.adibitz.com";
const NEW = "https://sequilldb.app";

/** Serves the local build at the old and new domains, so each has its own browser storage. */
async function serveDomains(context: BrowserContext, baseURL: string): Promise<void> {
  for (const origin of [OLD, "https://sequill.vercel.app", NEW]) {
    await context.route(`${origin}/**`, async (route) => {
      const url = route.request().url().replace(origin, baseURL);
      const fetch = () => route.fetch({ url });
      // Retried once: with every worker busy the local server can drop a request.
      // A route still answering when the test ends has nothing left to answer.
      await fetch()
        .catch(fetch)
        .then(
          (response) => route.fulfill({ response }),
          () => undefined,
        );
    });
  }
}

test.afterEach(async ({ context }) => {
  await context.unrouteAll({ behavior: "ignoreErrors" });
});

test("an old domain with nothing saved sends visitors to the same page on the new one", async ({
  page,
  context,
  baseURL,
}) => {
  await serveDomains(context, baseURL!);
  await page.goto("https://sequill.vercel.app/download?from=test");
  await expect(page).toHaveURL(`${NEW}/download?from=test`);
});

test("the move button copies databases and settings to the new domain", async ({
  page,
  context,
  baseURL,
}) => {
  // Builds the sample and boots SQLite on two domains, which takes a while with every worker busy.
  test.setTimeout(90_000);
  await serveDomains(context, baseURL!);

  // Saved data on the old domain: storage first, so its first visit isn't redirected.
  await page.goto(`${OLD}/robots.txt`);
  await page.evaluate(() =>
    navigator.storage
      .getDirectory()
      .then((d) => d.getDirectoryHandle(".pastel-sqlite", { create: true })),
  );
  await page.goto(`${OLD}/app`);
  await page.getByRole("main").getByRole("button", { name: "Try the sample" }).click();
  await expect(page.getByRole("heading", { name: /Pick a table/ })).toBeVisible({
    timeout: 30_000,
  });

  await page.goto(`${OLD}/`);
  const banner = page.locator("#domain-move-banner");
  await expect(banner).toContainText("We're moving to sequilldb.app");
  const opened = context.waitForEvent("page");
  await banner.getByRole("button", { name: "Move my databases to sequilldb.app" }).click();
  const moved = await opened;

  await expect(moved.getByRole("heading", { name: "Your databases are here" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(moved.getByRole("status")).toContainText("Moved 1 database and your settings.");
  // The old tab follows to the new domain once the move is done.
  await expect(page).toHaveURL(`${NEW}/`);

  // The database kept its id, so the editor reopens it as the last one used.
  await moved.getByRole("link", { name: "Open the editor" }).click();
  await expect(moved.getByRole("heading", { name: /Pick a table/ })).toBeVisible({
    timeout: 30_000,
  });

  // Once moved, the old domain redirects even though its copy is still there.
  await page.goto(`${OLD}/vis`);
  await expect(page).toHaveURL(`${NEW}/vis`);
});
