import { expect, test, type Page } from "@playwright/test";
import { createSample } from "./helpers";

const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
const edges = (page: Page) => page.locator(".react-flow__edge");

/** The header badge shown while the design has unsaved changes; a click saves. */
const unsavedBadge = (page: Page) =>
  page.getByRole("button", { name: /^Unsaved (changes|design)/ });

/** Saves the design into the open database after reviewing its SQL. */
async function saveToDatabase(page: Page, dbName = "Sample shop") {
  await page.getByRole("button", { name: "Save options" }).click();
  await page.getByRole("menuitem", { name: new RegExp(`Review and save to ${dbName}`) }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save to database" }).click();
}

/** The database menu shared by the editor and the schema page. */
const switcher = (page: Page) => page.getByRole("button", { name: /^Database: / });

async function switchTo(page: Page, name: string) {
  await switcher(page).click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${name}`) }).click();
}

/** Adds a table and gives it a name from the outline (the shared designer names it table_1 first). */
async function addTable(page: Page, name: string) {
  await page.getByRole("button", { name: "Add table" }).first().click();
  await page.getByRole("button", { name: "Actions for table_1" }).click();
  await page.getByRole("menuitem", { name: "Rename table" }).click();
  await page.getByRole("textbox", { name: "New name for table_1" }).fill(name);
  await page.keyboard.press("Enter");
}

async function openVisualizer(page: Page) {
  await page.goto("/vis");
  await expect(page.locator(".react-flow__node").first()).toBeVisible({ timeout: 30_000 });
}

test("draws a database's tables and foreign keys", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await expect(edges(page)).toHaveCount(3);
  await expect(node(page, "t:order_totals")).toContainText("view");
  // Each key and index of a column has its own icon.
  const customerId = node(page, "t:orders")
    .getByRole("listitem")
    .filter({ hasText: "customer_id" });
  await expect(customerId.getByRole("img", { name: "Foreign key to customers" })).toBeVisible();
  await expect(customerId.getByRole("img", { name: "Indexed" })).toBeVisible();
  await expect(
    node(page, "t:order_items").getByRole("img", {
      name: "Primary key together with product_id",
    }),
  ).toBeVisible();
  // The legend says what each icon means; a click on the canvas closes it.
  await page.getByRole("button", { name: "What the icons mean" }).click();
  const legend = page.getByRole("dialog", { name: "What the icons mean" });
  await expect(legend.getByRole("listitem")).toHaveCount(7);
  await page.locator(".react-flow__pane").click({ position: { x: 600, y: 20 } });
  await expect(legend).toBeHidden();

  // The outline on the left lists every table with its columns and types.
  const outline = page.getByRole("navigation", { name: "Tables and columns" });
  const orderColumns = outline.getByRole("list", { name: "orders columns" });
  // Tables start collapsed; expanding one shows its columns.
  await expect(orderColumns).toHaveCount(0);
  await outline.getByRole("button", { name: "Expand orders" }).click();
  await expect(orderColumns).toContainText("customer_id");
  await expect(orderColumns.getByRole("button", { name: /^Edit column/ })).toHaveCount(5);
  await expect(orderColumns.getByRole("listitem").nth(1)).toContainText("INTEGER");
  await outline.getByRole("searchbox", { name: "Find a table or column" }).fill("price");
  await expect(outline.getByRole("button", { name: /^products/ })).toBeVisible();
  await expect(outline.getByRole("button", { name: /^customers/ })).toHaveCount(0);
  await outline.getByRole("searchbox", { name: "Find a table or column" }).fill("");
  await outline.getByRole("button", { name: /^orders/ }).click();
  await expect(node(page, "t:orders")).toHaveClass(/selected/);

  // The sidebar can be hidden from its header and brought back from the toolbar; it stays as left.
  await page.getByRole("button", { name: "Hide tables sidebar" }).click();
  await expect(outline).toBeHidden();
  await page.reload();
  await expect(page.locator(".react-flow__node").first()).toBeVisible({ timeout: 30_000 });
  await expect(outline).toBeHidden();
  await page.getByRole("button", { name: "Show tables sidebar" }).click();
  await expect(outline).toBeVisible();
});

test("designs a new related table and applies it to the database", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);

  await addTable(page, "reviews");
  await page.getByRole("button", { name: "Actions for reviews" }).click();
  await page.getByRole("menuitem", { name: "Add column" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Name" }).fill("product_id");
  await page.keyboard.press("Escape");

  const draftNode = page.locator('.react-flow__node[data-id^="d:"]');
  await expect(draftNode).toContainText("reviews");
  // Adding a table pans to it; bring every table back into view before drawing a line.
  await page.getByRole("button", { name: "Fit everything in view" }).click();
  // Drawn backwards on purpose: from the target column to the new one works too.
  await node(page, "t:products")
    .locator('.react-flow__handle[data-handleid="R:id"]')
    .dragTo(draftNode.locator('.react-flow__handle[data-handleid="L:product_id"]'));
  await expect(edges(page)).toHaveCount(4);
  await expect(page.locator(".react-flow__edge.is-draft")).toHaveCount(1);

  // Columns of different types can't be linked: orders.status is TEXT, customers.id INTEGER.
  await node(page, "t:orders")
    .locator('.react-flow__handle[data-handleid="R:status"]')
    .dragTo(node(page, "t:customers").locator('.react-flow__handle[data-handleid="L:id"]'));
  await expect(page.getByText(/linked columns need the same type/)).toBeVisible();
  await expect(edges(page)).toHaveCount(4);

  await page.locator(".react-flow__pane").click({ position: { x: 20, y: 300 } });
  await expect(unsavedBadge(page)).toBeVisible();
  await page.getByRole("button", { name: "Save options" }).click();
  await expect(page.getByRole("menu")).toContainText("1 new table");
  await page.getByRole("menuitem", { name: /Review and save to Sample shop/ }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText('CREATE TABLE "reviews"');
  // The new column took the type of the column it points at.
  await expect(dialog).toContainText('"product_id" INTEGER REFERENCES "products"("id")');
  await dialog.getByRole("button", { name: "Save to database" }).click();

  await expect(node(page, "t:reviews")).toBeVisible();
  await expect(unsavedBadge(page)).toHaveCount(0);
  await expect(page.locator(".react-flow__edge.is-draft")).toHaveCount(0);
  await expect(edges(page)).toHaveCount(4);
});

test("reorders a table's columns by dragging and with the arrow keys", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);
  const outline = page.getByRole("navigation", { name: "Tables and columns" });
  await outline.getByRole("button", { name: "Expand products" }).click();
  const columns = outline.getByRole("list", { name: "products columns" });
  const names = async () =>
    (await columns.getByRole("button", { name: /^Edit column/ }).all()).reduce<Promise<string[]>>(
      async (list, b) => [
        ...(await list),
        /column (.+) of/.exec((await b.getAttribute("aria-label")) ?? "")![1],
      ],
      Promise.resolve([]),
    );
  const [first, second, third, ...rest] = await names();
  const handle = (name: string) =>
    columns.getByRole("button", { name: new RegExp(`^Move column ${name},`) });
  const drag = async (name: string, rows: number) => {
    await handle(name).hover();
    const box = (await handle(name).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.down();
    await page.mouse.move(x, y + (rows * box.height) / 2, { steps: 4 });
    await page.mouse.move(x, y + rows * box.height, { steps: 4 });
  };

  // Escape puts the row back.
  await drag(first, 2);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await names()).toEqual([first, second, third, ...rest]);

  await drag(first, 2);
  await page.mouse.up();
  expect(await names()).toEqual([second, third, first, ...rest]);

  await handle(first).focus();
  await page.keyboard.press("ArrowUp");
  await expect(handle(first)).toBeFocused();
  expect(await names()).toEqual([second, first, third, ...rest]);
  // The diagram shows the same order.
  await expect(node(page, "t:products").getByRole("listitem").nth(1)).toContainText(first);

  await saveToDatabase(page);
  await expect(unsavedBadge(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".react-flow__node").first()).toBeVisible({ timeout: 30_000 });
  await outline.getByRole("button", { name: "Expand products" }).click();
  expect(await names()).toEqual([second, first, third, ...rest]);
  await expect(edges(page)).toHaveCount(3);
});

test("designs on a new empty database and saves the table into it", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);
  // The shared designer needs a database, so a design starts from an empty one.
  await switcher(page).click();
  await page.getByRole("menuitem", { name: "New empty database" }).click();
  const newDb = page.getByRole("dialog");
  await newDb.getByLabel("Name").fill("Designed");
  await newDb.getByRole("button", { name: "Create" }).click();
  await expect(switcher(page)).toHaveAccessibleName("Database: Designed");
  await expect(page.getByText("Nothing to draw yet")).toBeVisible();

  await addTable(page, "notes");
  await page.locator(".react-flow__pane").click({ position: { x: 20, y: 300 } });
  await unsavedBadge(page).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save to database" }).click();
  await expect(node(page, "t:notes")).toBeVisible();
});

test("tables keep their own colors: presets, custom, and through apply", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);
  const outline = page.getByRole("navigation", { name: "Tables and columns" });
  const header = (id: string) => node(page, id).locator(":scope > div > div").first();

  // Preset from the dot in the outline.
  await outline.getByRole("button", { name: /^Color for customers/ }).click();
  await page
    .getByRole("radiogroup", { name: "Color for customers" })
    .getByRole("radio", { name: "Mint" })
    .click();
  // The popover stays open after a pick; a click on the empty canvas closes it.
  await page.locator(".react-flow__pane").click({ position: { x: 5, y: 300 } });
  await expect(page.getByRole("radiogroup", { name: "Color for customers" })).toHaveCount(0);
  await expect(outline.getByRole("button", { name: "Color for customers: Mint" })).toBeVisible();
  await expect(header("t:customers")).toHaveCSS("box-shadow", /inset/);

  // Custom color from the outline's color popover.
  await outline.getByRole("button", { name: /^Color for orders/ }).click();
  await page
    .getByRole("radiogroup", { name: "Color for orders" })
    .getByRole("radio", { name: "Custom color" })
    .fill("#ff8800");
  await outline.getByRole("button", { name: /^Color for orders/ }).click();
  await expect(outline.getByRole("button", { name: "Color for orders: #FF8800" })).toBeVisible();
  await expect(header("t:orders")).toHaveCSS("box-shadow", /rgb\(255, 136, 0\)/);

  // A new table keeps its color once applied.
  await page.getByRole("button", { name: "Add table" }).first().click();
  await outline.getByRole("button", { name: /^Color for table_1/ }).click();
  await page
    .getByRole("radiogroup", { name: "Color for table_1" })
    .getByRole("radio", { name: "Rose" })
    .click();
  await outline.getByRole("button", { name: /^Color for table_1/ }).click();
  await saveToDatabase(page);
  await expect(node(page, "t:table_1")).toBeVisible();
  await expect(outline.getByRole("button", { name: "Color for table_1: Rose" })).toBeVisible();

  await page.reload();
  await expect(outline.getByRole("button", { name: "Color for customers: Mint" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(outline.getByRole("button", { name: "Color for orders: #FF8800" })).toBeVisible();
  await expect(outline.getByRole("button", { name: "Color for table_1: Rose" })).toBeVisible();
});

test("saves a design as a new database and leaves the original untouched", async ({ page }) => {
  await createSample(page);
  await openVisualizer(page);
  await addTable(page, "wishlist");

  await page.getByRole("button", { name: "Save options" }).click();
  await page.getByRole("menuitem", { name: /Save as a new database/ }).click();
  await page.getByLabel("Database name").fill("Shop v2");
  await page.getByRole("button", { name: "Create database" }).click();

  // The new database has the whole schema plus the new table, with empty tables.
  await expect(switcher(page)).toHaveAccessibleName("Database: Shop v2");
  await expect(node(page, "t:wishlist")).toBeVisible();
  await expect(edges(page)).toHaveCount(3);

  // The original still has its rows and no new table, and its draft is gone.
  await switchTo(page, "Sample shop");
  await expect(node(page, "t:customers")).toBeVisible();
  await expect(node(page, "t:wishlist")).toHaveCount(0);
  await expect(unsavedBadge(page)).toHaveCount(0);
});

test("the same databases on both pages; unsaved designs stay drafts until saved", async ({
  page,
}) => {
  await createSample(page);
  await openVisualizer(page);
  const unsaved = unsavedBadge(page);
  await page.getByRole("button", { name: "Add table" }).first().click();
  await expect(unsaved).toBeVisible();

  // A database created from the schema page's menu is a real one, listed everywhere.
  await switcher(page).click();
  await page.getByRole("menuitem", { name: "New empty database" }).click();
  const newDb = page.getByRole("dialog");
  await newDb.getByLabel("Name").fill("Other");
  await newDb.getByRole("button", { name: "Create" }).click();
  await expect(switcher(page)).toHaveAccessibleName("Database: Other");
  await expect(page.getByText("Nothing to draw yet")).toBeVisible();

  // Sample shop's design was kept as a draft and is marked in the menu.
  await switcher(page).click();
  await expect(page.getByRole("menuitemradio", { name: /^Sample shop/ })).toContainText("draft");
  await page.getByRole("menuitemradio", { name: /^Sample shop/ }).click();
  await expect(unsaved).toBeVisible();

  // Leaving with unsaved changes asks first; discarding leaves the database as it was.
  await switchTo(page, "Other");
  const guard = page.getByRole("alertdialog");
  await expect(guard).toContainText("hasn't been saved to Sample shop");
  await guard.getByRole("button", { name: "Discard changes" }).click();
  await expect(switcher(page)).toHaveAccessibleName("Database: Other");
  await switchTo(page, "Sample shop");
  await expect(unsaved).toHaveCount(0);
  await expect(node(page, "t:table_1")).toHaveCount(0);

  // Keeping a draft and going to the editor: the editor's menu shows it too.
  await page.getByRole("button", { name: "Add table" }).first().click();
  await page.getByRole("button", { name: "Page: Schema" }).click();
  await page.getByRole("menuitemradio", { name: "Editor" }).click();
  await guard.getByRole("button", { name: "Keep as draft" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(switcher(page)).toHaveAccessibleName("Database: Sample shop", { timeout: 30_000 });
  await switcher(page).click();
  await expect(page.getByRole("menuitemradio", { name: /^Sample shop/ })).toContainText("draft");
  await expect(page.getByRole("menuitemradio", { name: /^Other/ })).toBeVisible();
});

test("edits existing tables and columns from the outline, then saves with the badge", async ({
  page,
}) => {
  await createSample(page);
  await openVisualizer(page);
  const outline = page.getByRole("navigation", { name: "Tables and columns" });
  const editor = page.getByRole("dialog");
  await outline.getByRole("button", { name: "Expand all tables" }).click();

  // Rename a column.
  await outline.getByRole("button", { name: "Edit column city of customers" }).click();
  await editor.getByRole("textbox", { name: "Name" }).fill("town");
  // A click on the canvas closes the editor (the canvas swallows pointer events).
  const pane = page.locator(".react-flow__pane");
  const box = (await pane.boundingBox())!;
  await pane.click({ position: { x: box.width - 40, y: 80 } });
  await expect(editor).toHaveCount(0);
  await expect(outline.getByRole("list", { name: "customers columns" })).toContainText("town");

  // Delete a column: it stays listed as deleted until saved, and can be restored.
  await outline.getByRole("button", { name: "Edit column note of orders" }).click();
  await editor.getByRole("button", { name: "Delete column note" }).click();
  await expect(editor.getByRole("button", { name: "Restore column" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(outline.getByLabel("Deleted when you save")).toHaveCount(1);

  // Rename a table and add a column from the table menu.
  await outline.getByRole("button", { name: "Actions for products" }).click();
  await page.getByRole("menuitem", { name: "Rename table" }).click();
  await outline.getByRole("textbox", { name: "New name for products" }).fill("items");
  await page.keyboard.press("Enter");
  await expect(node(page, "t:products")).toContainText("renamed from products");
  await outline.getByRole("button", { name: "Actions for orders" }).click();
  await page.getByRole("menuitem", { name: "Add column" }).click();
  await editor.getByRole("textbox", { name: "Name" }).fill("channel");
  // Picking from a dropdown inside the editor keeps it open.
  await editor.getByRole("combobox", { name: "Type" }).click();
  await page.getByRole("option", { name: /^INTEGER / }).click();
  await expect(editor.getByRole("combobox", { name: "Type" }).first()).toHaveText("INTEGER");
  await page.keyboard.press("Escape");

  // Nothing is in the database yet; the badge opens the review, which saves it all.
  await unsavedBadge(page).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save to database" }).click();
  await expect(unsavedBadge(page)).toHaveCount(0);
  await expect(node(page, "t:items")).toBeVisible();

  // The same editor opens from a column on a table card.
  await node(page, "t:customers").getByRole("button", { name: "Edit column town" }).click();
  await expect(editor.getByRole("textbox", { name: "Name" })).toHaveValue("town");
  await page.keyboard.press("Escape");
  const orders = outline.getByRole("list", { name: "orders columns" });
  await expect(orders).toContainText("channel");
  await expect(orders).not.toContainText("note");

  await page.reload();
  await outline.getByRole("button", { name: "Expand customers" }).click({ timeout: 30_000 });
  await expect(outline.getByRole("list", { name: "customers columns" })).toContainText("town");
  await expect(node(page, "t:items")).toBeVisible();
  await expect(unsavedBadge(page)).toHaveCount(0);
});
