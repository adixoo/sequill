import { expect, test } from "@playwright/test";

const RELEASE_FILES = /^https:\/\/github\.com\/adixoo\/sequill\/releases\/download\/desktop-v/;

test("the download page offers this system's installer and every system's files", async ({
  page,
}) => {
  await page.goto("/download");
  await expect(page.getByRole("heading", { level: 1, name: "Download SequillDB" })).toBeVisible();

  // The tests run on Windows in desktop Chrome's user agent, so the big tile offers the Windows installer.
  // The big tile, whose name goes on with the file; the header button is only "Download for Windows".
  const primary = page.getByRole("link", { name: /^Download for Windows ./ });
  await expect(primary).toHaveAttribute("href", RELEASE_FILES);
  await expect(primary).toHaveAttribute("href", /setup\.exe$/);

  const platforms = page.locator("#platforms");
  for (const system of ["Windows", "macOS", "Linux"]) {
    await expect(platforms.getByRole("heading", { level: 2, name: system })).toBeVisible();
  }
  const links = platforms.getByRole("link");
  await expect(links).toHaveCount(7);
  for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
    expect(href).toMatch(RELEASE_FILES);
  }

  const cli = page.locator("#cli");
  await expect(
    cli.getByRole("heading", { level: 2, name: "Or use the command line" }),
  ).toBeVisible();
  await expect(cli.getByRole("button", { name: "Copy the Windows install command" })).toBeVisible();

  await expect(page.getByRole("heading", { name: "Or install it from the browser" })).toBeVisible();
  await expect(page.locator("#whats-new").getByRole("heading", { level: 2 })).toHaveText(
    /^New in \d+\.\d+\.\d+/,
  );
});

test("the landing page links to the download page", async ({ page }) => {
  await page.goto("/");
  const desktop = page.locator("#desktop");
  await expect(
    desktop.getByRole("heading", { level: 2, name: "Also on your desktop" }),
  ).toBeVisible();
  await expect(desktop.getByRole("link", { name: "Download the desktop app" })).toHaveAttribute(
    "href",
    "/download",
  );
  await expect(page.getByRole("link", { name: "or get the desktop app" })).toHaveAttribute(
    "href",
    "/download",
  );
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: "Desktop app", exact: true }),
  ).toHaveAttribute("href", "/download");
});

test("the footer links to both projects on GitHub", async ({ page }) => {
  for (const path of ["/", "/download"]) {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Web app on GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/adixoo/sequill",
    );
    await expect(footer.getByRole("link", { name: "Desktop app on GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/adixoo/sequill/tree/master/apps/desktop",
    );
  }
});

test("the header offers this system's desktop app and the way to the CLI", async ({ page }) => {
  await page.goto("/download");
  const header = page.getByRole("banner");
  // The tests run on Windows in desktop Chrome's user agent.
  await expect(
    header.getByRole("link", { name: "Download for Windows", exact: true }),
  ).toHaveAttribute("href", RELEASE_FILES);
  await header.getByRole("link", { name: "Install the CLI" }).click();
  await expect(page).toHaveURL(/#cli$/);
  await expect(page.getByRole("heading", { name: "Or use the command line" })).toBeInViewport();
});

for (const [device, userAgent, platform] of [
  ["Android", "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36", "Linux armv8l"],
  [
    "Android asking for the desktop site",
    "Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0",
    "Linux aarch64",
  ],
] as const) {
  test(`the header sends ${device} to the browser install`, async ({ browser }) => {
    const context = await browser.newContext({ userAgent });
    await context.addInitScript((p) => {
      Object.defineProperty(Navigator.prototype, "platform", { get: () => p });
      Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });
    }, platform);
    const page = await context.newPage();
    await page.goto("/download");
    const header = page.getByRole("banner");
    await expect(
      header.getByRole("link", { name: "Install from the browser", exact: true }),
    ).toHaveAttribute("href", "#browser");
    await expect(header.getByRole("link", { name: "Install the CLI" })).toHaveCount(0);
    await context.close();
  });
}
