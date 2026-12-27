import { expect, test } from "@playwright/test";
import { join } from "node:path";
import {
  cell,
  createSample,
  expectDatabaseOpen,
  expectRowCount,
  openEditor,
  openTable,
} from "./helpers";

test("landing page links to the editor, which boots behind a loader", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sequill");
  await page.getByRole("link", { name: "Open the editor" }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Open a database to begin" })).toBeVisible({
    timeout: 30_000,
  });
});

test("edits a cell and the change survives a reload", async ({ page }) => {
  await createSample(page);
  await openTable(page, "orders");

  const status = cell(page, 4, 3);
  await status.dblclick();
  const input = page.getByRole("textbox", { name: "Edit status" });
  await input.fill("bogus");
  await input.press("Enter");
  await expect(page.getByText(/CHECK constraint failed/)).toBeVisible();
  await expect(cell(page, 4, 3)).not.toHaveText("bogus");

  await cell(page, 4, 3).dblclick();
  await page.getByRole("textbox", { name: "Edit status" }).fill("paid");
  await page.keyboard.press("Enter");
  await expect(cell(page, 4, 3)).toHaveText("paid");

  await page.reload();
  await expectDatabaseOpen(page);
  await openTable(page, "orders");
  await expect(cell(page, 4, 3)).toHaveText("paid");
});

test("sorts, searches and filters through SQLite", async ({ page }) => {
  await createSample(page);
  await openTable(page, "orders");
  await expectRowCount(page, 150);

  const orderedAt = page.getByRole("columnheader", { name: /ordered_at/ });
  await orderedAt.getByRole("button").first().click();
  await orderedAt.getByRole("button").first().click();
  await expect(orderedAt).toHaveAttribute("aria-sort", "descending");
  await expect(cell(page, 1, 2)).toHaveText("2024-10-18 16:09:00");

  await page.getByRole("searchbox", { name: "Search orders" }).fill("gift");
  await expectRowCount(page, 13);
  await page.getByRole("searchbox", { name: "Search orders" }).fill("");

  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("combobox", { name: "Column" }).click();
  await page.getByRole("option", { name: "status" }).click();
  await page.getByRole("combobox", { name: "Condition" }).click();
  await page.getByRole("option", { name: "equals", exact: true }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("cancelled");
  await page.getByRole("button", { name: "Apply" }).click();
  await expectRowCount(page, 15);
});

test("adds a row from the inspector and deletes it", async ({ page }) => {
  await createSample(page);
  await openTable(page, "customers");
  await expectRowCount(page, 60);

  await page.getByRole("button", { name: "Add row" }).click();
  await page.getByLabel("name", { exact: true }).fill("Zoe Test");
  await page.getByLabel("email", { exact: true }).fill("zoe@example.com");
  await page.getByRole("button", { name: "Insert row" }).click();
  await expectRowCount(page, 61);

  await page.getByRole("searchbox", { name: "Search customers" }).fill("zoe@example");
  await expectRowCount(page, 1);
  await page.getByRole("checkbox", { name: "Select row 1", exact: true }).click();
  await page.getByRole("button", { name: /^Delete 1$/ }).click();
  await expect(page.getByRole("alertdialog")).toContainText("DELETE FROM");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expectRowCount(page, 0);
});

test("the row editor saves NULL, defaults, JSON and a duplicated row's bytes", async ({ page }) => {
  await createSample(page);
  const runSql = async (sql: string) => {
    await page.getByRole("button", { name: "New query" }).first().click();
    await page.locator(".cm-content").click();
    await page.keyboard.insertText(sql);
    await page.keyboard.press("Control+Enter");
  };
  await runSql(
    `CREATE TABLE things (id INTEGER PRIMARY KEY, name TEXT, kind TEXT DEFAULT 'plain', doc TEXT, photo BLOB);
     INSERT INTO things (name, kind, doc, photo) VALUES ('first', 'odd', '{"a":1}', x'00FF10');`,
  );
  await openTable(page, "things");

  await cell(page, 1, 1).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Open row" }).click();
  await page.getByRole("button", { name: "Set name to NULL" }).click();
  await page.getByRole("button", { name: "Format JSON" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(cell(page, 1, 1)).toHaveText("NULL");

  await cell(page, 1, 1).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Duplicate row" }).click();
  await page.getByLabel("name", { exact: true }).fill("copy");
  await page.getByLabel("kind", { exact: true }).fill("other");
  await page
    .getByRole("listitem")
    .filter({ has: page.getByLabel("kind", { exact: true }) })
    .getByRole("button", { name: "Use default" })
    .click();
  await page.getByRole("button", { name: "Insert row" }).click();
  await expectRowCount(page, 2);

  await runSql(
    "SELECT group_concat(concat_ws('|', id, ifnull(name, 'null'), kind, hex(photo), length(doc)), ' ; ') FROM things;",
  );
  await expect(page.getByRole("grid", { name: "Query results" })).toContainText(
    "1|null|odd|00FF10|12 ; 2|copy|plain|00FF10|12",
  );
});

test("runs SQL in the console with one result per statement", async ({ page }) => {
  await createSample(page);
  await page.getByRole("button", { name: "New query" }).first().click();
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.insertText("SELECT count(*) AS n FROM products;\nSELECT name FROM nope;");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("alert").filter({ hasText: "no such table" })).toContainText(
    "no such table: nope",
  );
  await page.getByRole("tab", { name: /SELECT count/ }).click();
  await expect(page.getByRole("grid", { name: "Query results" })).toContainText("40");
});

test("creates a table, adds a column and shows it in the structure", async ({ page }) => {
  await createSample(page);
  await page.getByRole("button", { name: "New table" }).first().click();
  await page.getByLabel("Table name").fill("notes");
  await page.getByRole("textbox", { name: "Column name" }).nth(1).fill("body");
  await expect(page.getByRole("dialog")).toContainText('CREATE TABLE "notes"');
  await page.getByRole("button", { name: "Create table" }).click();
  await expect(page.getByRole("grid", { name: "notes rows" })).toBeVisible();

  await page.getByRole("radio", { name: "Structure" }).click();
  await page.getByRole("button", { name: "Add column" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Name" }).fill("pinned");
  await page.getByRole("button", { name: "Add column" }).last().click();
  await expect(page.getByRole("table")).toContainText("pinned");
});

test("imports a CSV file into a new table with detected types", async ({ page }) => {
  await createSample(page);
  // The start of an import is a command in the palette.
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Import CSV or JSON" }).click();
  await page
    .locator('input[type=file][accept*=".csv"]')
    .setInputFiles(join(__dirname, "fixtures", "people.csv"));
  await expect(page.getByRole("dialog")).toContainText('"zip" TEXT');
  await expect(page.getByRole("dialog")).toContainText('"age" INTEGER');
  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(page.getByRole("grid", { name: "people rows" })).toBeVisible();
  await expectRowCount(page, 3);
  await expect(page.getByRole("grid", { name: "people rows" })).toContainText('Chloé "Clo" Martin');
  await expect(page.getByRole("grid", { name: "people rows" })).toContainText("02903");
});

test("exports CSV and downloads the database file", async ({ page }) => {
  await createSample(page);
  await openTable(page, "products");
  await page.getByRole("button", { name: "Export" }).click();
  const csv = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /^CSV/ }).click();
  const csvFile = await csv;
  expect(csvFile.suggestedFilename()).toBe("products.csv");

  await page.getByRole("button", { name: /Sample shop/ }).click();
  const db = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Download" }).click();
  await page.getByRole("menuitem", { name: "SQLite file" }).click();
  const dbFile = await db;
  expect(dbFile.suggestedFilename()).toBe("Sample_shop.sqlite");
});

test("the settings menu switches between light and dark", async ({ page }) => {
  // Dark is the default, even when the system prefers light; there's no "system" mode.
  await page.emulateMedia({ colorScheme: "light" });
  await openEditor(page);
  const html = page.locator("html");
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Settings" }).click();
  const theme = page.getByRole("radiogroup", { name: "Theme" });
  await theme.getByRole("radio", { name: "Light" }).click();
  await expect(html).not.toHaveClass(/dark/);
  await theme.getByRole("radio", { name: "Dark" }).click();
  await expect(html).toHaveClass(/dark/);
});

test("the command palette opens with Ctrl+K and jumps to a table", async ({ page }) => {
  await createSample(page);
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Jump to" });
  await palette.getByPlaceholder("Search tables, views, actions…").fill("open products");
  await palette.getByRole("option", { name: "products" }).first().click();
  await expect(palette).toBeHidden();
  await expect(page.getByRole("grid", { name: "products rows" })).toBeVisible();
});

test("saves a query, keeps it across reloads, and renames and deletes it", async ({ page }) => {
  await createSample(page);
  await page.getByRole("button", { name: "New query" }).first().click();
  await page.locator(".cm-content").click();
  await page.keyboard.insertText("-- Top products\nSELECT name FROM products LIMIT 3;");

  // The first save asks for a name, suggested from the leading comment.
  await page.keyboard.press("Control+s");
  const dialog = page.getByRole("dialog", { name: "Save query" });
  await expect(dialog.getByLabel("Name")).toHaveValue("Top products");
  await dialog.getByRole("button", { name: "Save" }).click();
  const tabs = page.getByRole("group", { name: "Open tabs" });
  await expect(tabs.getByRole("button", { name: "Top products", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
  const sidebar = page.getByRole("navigation", { name: "Database" });
  await expect(sidebar.getByRole("button", { name: "Top products", exact: true })).toBeVisible();

  // Edits mark the tab; saving again updates the query without asking.
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText("\n-- edited");
  await expect(tabs.getByRole("button", { name: "Top products (unsaved changes)" })).toBeVisible();
  await page.keyboard.press("Control+s");
  await expect(dialog).toBeHidden();
  await expect(tabs.getByRole("button", { name: "Top products", exact: true })).toBeVisible();

  await page.reload();
  await expectDatabaseOpen(page);
  await sidebar.getByRole("button", { name: "Top products", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("-- edited");

  await sidebar.getByRole("button", { name: "Actions for Top products" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const rename = page.getByRole("dialog", { name: "Rename saved query" });
  await rename.getByLabel("Name").fill("Best sellers");
  await rename.getByRole("button", { name: "Rename" }).click();
  await expect(tabs.getByRole("button", { name: "Best sellers", exact: true })).toBeVisible();

  await sidebar.getByRole("button", { name: "Actions for Best sellers" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(sidebar.getByRole("button", { name: "Best sellers", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(sidebar.getByRole("button", { name: "Best sellers", exact: true })).toBeVisible();
});

test("groups saved queries in folders by dragging, and keeps them across reloads", async ({
  page,
}) => {
  await createSample(page);
  const sidebar = page.getByRole("navigation", { name: "Database" });
  for (const name of ["First", "Second"]) {
    await page.getByRole("button", { name: "New query" }).first().click();
    await page.locator(".cm-content").click();
    await page.keyboard.insertText(`SELECT '${name}'`);
    await page.keyboard.press("Control+s");
    const save = page.getByRole("dialog", { name: "Save query" });
    await save.getByLabel("Name").fill(name);
    await save.getByRole("button", { name: "Save" }).click();
    await expect(sidebar.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await sidebar.getByRole("button", { name: "New folder for saved queries" }).click();
  const create = page.getByRole("dialog", { name: "New folder" });
  await create.getByLabel("Name").fill("Reports");
  await create.getByRole("button", { name: "Create" }).click();

  /** The names of the list's lines, top to bottom, read from their drag handles. */
  const order = () =>
    sidebar
      .getByRole("button", { name: /^Move (query|folder) / })
      .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")!.split(" ").pop()));
  await expect.poll(order).toEqual(["Second", "First", "Reports"]);

  const handle = sidebar.getByRole("button", { name: "Move query Second" });
  await handle.scrollIntoViewIfNeeded();
  const from = (await handle.boundingBox())!;
  const to = (await sidebar.getByRole("button", { name: "Move folder Reports" }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(order).toEqual(["First", "Reports", "Second"]);

  await page.reload();
  await expect.poll(order, { timeout: 30_000 }).toEqual(["First", "Reports", "Second"]);

  // The arrow keys do the same.
  await sidebar.getByRole("button", { name: "Move query First" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(order).toEqual(["Reports", "First", "Second"]);

  // Deleting the folder keeps the queries.
  await sidebar.getByRole("button", { name: "Actions for Reports" }).click();
  await page.getByRole("menuitem", { name: "Delete folder" }).click();
  await expect.poll(order).toEqual(["Second", "First"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(order).toEqual(["Reports", "First", "Second"]);
});

test("the title follows the page, and the density comes back after a visit to the landing page", async ({
  page,
}) => {
  const density = () => page.evaluate(() => document.documentElement.dataset.density);
  await page.goto("/");
  await page.getByRole("link", { name: "Open the editor" }).first().click();
  await expect(page.getByRole("heading", { name: "Open a database to begin" })).toBeVisible({
    timeout: 30_000,
  });
  await expect.poll(density).toBe("compact");

  await page.getByRole("button", { name: "Page: Editor" }).click();
  await page.getByRole("menuitemradio", { name: "Schema" }).click();
  await expect(page).toHaveTitle(/^Schema · /);
  await page.goBack();
  await expect(page).toHaveTitle(/^Editor · /);

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sequill");
  await expect.poll(density).toBeUndefined();
  await page.getByRole("link", { name: "Open the editor" }).first().click();
  await expect(page.getByRole("heading", { name: "Open a database to begin" })).toBeVisible();
  await expect.poll(density).toBe("compact");
});
