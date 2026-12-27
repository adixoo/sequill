import { join } from "node:path";
import { expect, test } from "@playwright/test";

const fixture = (name: string) => join(__dirname, "fixtures", name);
/** Cloudflare Web Analytics posts page-view timings here on every page. */
const CLOUDFLARE_BEACON = "https://cloudflareinsights.com";

test("a SQLite file chosen on the landing page opens in the editor", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Sequill" })).toBeVisible();

  // The file input only reacts once React has hydrated; ScrollReveal marks the root on mount.
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const reader = page.locator("#your-file");
  // Before a file is chosen it shows the sample shop's file as an example.
  await expect(reader).toContainText("For example: Sample shop.sqlite");

  // Every request that carries a body, except the analytics page-view beacon. (Next's link
  // prefetch also sends HEAD requests, which carry nothing.)
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.postDataBuffer() && new URL(request.url()).origin !== CLOUDFLARE_BEACON) {
      sent.push(`${request.method()} ${request.url()}`);
    }
  });
  await reader.getByLabel("Choose a database file").setInputFiles(fixture("notes.sqlite"));
  await expect(page).toHaveURL(/\/app$/);
  const sidebar = page.getByRole("navigation", { name: "Database" });
  await expect(sidebar.getByRole("button", { name: /^notes( [\d,]+)?$/ })).toBeVisible({
    timeout: 30_000,
  });
  await expect(sidebar.getByRole("button", { name: /^tags( [\d,]+)?$/ })).toBeVisible();
  // Opening the file uploads nothing anywhere.
  expect(sent).toEqual([]);
});

test("a file that isn't SQLite stays on the landing page with the reason", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const reader = page.locator("#your-file");
  await reader.getByLabel("Choose a database file").setInputFiles(fixture("people.csv"));
  await expect(reader).toContainText("people.csv: This file doesn’t start with the SQLite header.");
  await expect(page).toHaveURL(/\/$/);
});

test("the first screen links to both products", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Open the editor" })).toHaveAttribute("href", "/app");
  await expect(nav.getByRole("link", { name: "Open the schema designer" })).toHaveAttribute(
    "href",
    "/vis",
  );
  await expect(nav.getByRole("link", { name: "Download app" })).toHaveAttribute(
    "href",
    "/download",
  );
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "adibitz", exact: true })).toHaveAttribute(
    "href",
    "https://adibitz.com",
  );
  await expect(footer.getByRole("link", { name: "More apps by adibitz" })).toHaveAttribute(
    "href",
    "https://adibitz.com/apps",
  );
  await expect(footer.getByRole("link", { name: /Product Hunt/ })).toHaveAttribute(
    "href",
    /^https:\/\/www\.producthunt\.com\/products\/sequill/,
  );
  await expect(
    page.getByRole("link", { name: "Learn them from beginner to advanced" }),
  ).toHaveAttribute("href", "https://database.adibitz.com/");
});

test("the command-line section copies each install and run command", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#cli");
  await expect(page.locator("html")).toHaveAttribute("data-reveal-ready", "");
  const cli = page.locator("#cli");
  await expect(cli.getByRole("heading", { level: 2, name: "Also in your terminal" })).toBeVisible();
  await expect(cli.getByRole("link", { name: /See sequill-cli on GitHub/ })).toHaveAttribute(
    "href",
    "https://github.com/adixoo/sequill/tree/master/apps/cli",
  );

  await cli.getByRole("button", { name: "Copy the macOS and Linux install command" }).click();
  await expect(
    cli.getByRole("button", { name: "Copied: the macOS and Linux install command" }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "curl -fsSL https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.sh | sh",
  );

  await cli.getByRole("button", { name: "Copy the start command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("sequill-cli start");

  // The prompt for an AI agent carries both installers and the manual to read.
  await cli.getByRole("button", { name: "Copy the prompt for your AI agent" }).click();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain("install.ps1 | iex");
  expect(prompt).toContain("install.sh | sh");
  expect(prompt).toContain("sequill-cli guide");
});

test("the line figures draw and stay hidden from screen readers", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".ln-figure[aria-hidden] > [data-hairline] > svg")).toHaveCount(10);
});

test("the orders board opens one row at a time", async ({ page }) => {
  await page.goto("/");
  const board = page.getByRole("list", { name: "Orders in the sample shop" });
  await expect(board.getByRole("button", { name: /^Asha Rao/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await board.getByRole("button", { name: /^Lena Ito/ }).click();
  await expect(board.getByRole("button", { name: /^Lena Ito/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(board).toContainText("3 × Copper Teapot, 4 × Pastel Planner, 1 × Ceramic Vase");
  await expect(board.getByRole("button", { name: /^Asha Rao/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("smooth scrolling runs on the home page only", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveClass(/\blenis\b/);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Open the editor" })
    .click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(root).not.toHaveClass(/\blenis\b/);
});

test("smooth scrolling stays off for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/\blenis\b/);
});

test("pages carry a share image that is served as a PNG", async ({ page, request }) => {
  await page.goto("/");
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toContain("/opengraph-image.png");
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );
  const response = await request.get(new URL(image!).pathname);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toBe("image/png");
});

test("an unknown address shows the not-found page with ways back", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(/^Page not found/);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  const ways = page.getByRole("navigation", { name: "Ways back" });
  for (const [name, href] of [
    ["Go to the home page", "/"],
    ["Open the editor", "/app"],
    ["Open the schema designer", "/vis"],
    ["Download the desktop app", "/download"],
  ]) {
    await expect(ways.getByRole("link", { name })).toHaveAttribute("href", href);
  }
});
