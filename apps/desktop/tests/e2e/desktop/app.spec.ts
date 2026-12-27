/**
 * The real desktop app end to end: the React UI, Tauri's IPC, the Rust engine on real files,
 * and the MCP server an assistant starts. Each test runs on a fresh data folder.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { cell, expectChanged, expectRowCount, goToPage, openTable, runSql } from "../helpers";
import { expect, test, type McpClient } from "./app";

test.describe.configure({ timeout: 180_000 });

/** Closes the first-run guide, which a fresh install shows. */
async function getStarted(page: Page): Promise<void> {
  const guide = page.getByRole("dialog", { name: "Welcome to Sequill" });
  await expect(guide).toBeVisible({ timeout: 30_000 });
  await guide.getByRole("button", { name: "Get started" }).click();
  await expect(guide).toHaveCount(0);
}

async function trySample(page: Page): Promise<void> {
  // The sidebar has one too.
  await page.getByRole("main").getByRole("button", { name: "Try the sample" }).click();
  await expect(page.getByRole("heading", { name: /Pick a table/ })).toBeVisible({
    timeout: 30_000,
  });
}

/** Turns on "Let assistants use Sequill" and "Allow changes" in the MCP dialog. */
async function allowAssistants(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^MCP: / }).click();
  const dialog = page.getByRole("dialog", { name: "Connect an AI assistant" });
  for (const name of ["Let assistants use Sequill", "Allow changes"]) {
    const toggle = dialog.getByRole("switch", { name });
    await toggle.click();
    await expect(toggle).toBeChecked();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}

const sidebarTable = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Database" })
    .getByRole("button", { name: new RegExp(`^${name}( [\\d,]+)?$`) });

test("first start shows the guide once; edits reach the file and survive a restart", async ({
  launch,
  dataDir,
}) => {
  let app = await launch();
  await getStarted(app.page);
  await expect(app.page.getByRole("button", { name: /^MCP: / })).toBeVisible();
  await trySample(app.page);
  await openTable(app.page, "orders");
  await cell(app.page, 4, 3).dblclick();
  await app.page.getByRole("textbox", { name: "Edit status" }).fill("paid");
  await app.page.keyboard.press("Enter");
  await expect(cell(app.page, 4, 3)).toHaveText("paid");
  // A real SQLite file in the data folder, not browser storage.
  expect(readdirSync(join(dataDir, "databases")).some((f) => f.endsWith(".sqlite3"))).toBe(true);
  await app.close();

  app = await launch();
  await expect(app.page.getByRole("heading", { name: /Pick a table/ })).toBeVisible({
    timeout: 30_000,
  });
  await expect(app.page.getByRole("dialog", { name: "Welcome to Sequill" })).toHaveCount(0);
  await openTable(app.page, "orders");
  await expect(cell(app.page, 4, 3)).toHaveText("paid");
});

test("saved queries and their folders are kept in the catalog and survive a restart", async ({
  launch,
}) => {
  let app = await launch();
  await getStarted(app.page);
  await trySample(app.page);
  const sidebar = (page: Page) => page.getByRole("navigation", { name: "Database" });
  /** The list's lines, top to bottom, read from their drag handles. */
  const lines = (page: Page) => () =>
    sidebar(page)
      .getByRole("button", { name: /^Move (query|folder) / })
      .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));

  await runSql(app.page, "SELECT 'kept'");
  await app.page.keyboard.press("Control+s");
  const save = app.page.getByRole("dialog", { name: "Save query" });
  await save.getByLabel("Name").fill("Kept");
  await save.getByRole("button", { name: "Save" }).click();
  await sidebar(app.page).getByRole("button", { name: "New folder for saved queries" }).click();
  const create = app.page.getByRole("dialog", { name: "New folder" });
  await create.getByLabel("Name").fill("Reports");
  await create.getByRole("button", { name: "Create" }).click();
  await expect.poll(lines(app.page)).toEqual(["Move query Kept", "Move folder Reports"]);

  const handle = sidebar(app.page).getByRole("button", { name: "Move query Kept" });
  await handle.scrollIntoViewIfNeeded();
  const from = (await handle.boundingBox())!;
  const to = (await sidebar(app.page)
    .getByRole("button", { name: "Move folder Reports" })
    .boundingBox())!;
  await app.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await app.page.mouse.down();
  await app.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await app.page.mouse.up();
  const moved = ["Move folder Reports", "Move query Kept"];
  await expect.poll(lines(app.page)).toEqual(moved);
  await app.close();

  app = await launch();
  await expect.poll(lines(app.page), { timeout: 30_000 }).toEqual(moved);
  await sidebar(app.page).getByRole("button", { name: "Kept", exact: true }).click();
  await expect(app.page.locator(".cm-content")).toContainText("SELECT 'kept'");
});

test("an assistant works through the open app, and again after the app closes and reopens", async ({
  launch,
  mcp,
}) => {
  let app = await launch();
  await getStarted(app.page);
  await trySample(app.page);
  await allowAssistants(app.page);

  // Two at once, like Claude's chat and Code.
  const [assistant, other] = await Promise.all([mcp(), mcp()]);
  expect(await assistant.call("app_info")).toContain("Sample shop");
  expect(await other.call("app_info")).toContain("Sample shop");
  await assistant.call("execute", {
    database: "Sample shop",
    sql: "CREATE TABLE from_ai (id INTEGER PRIMARY KEY, note TEXT); INSERT INTO from_ai (note) VALUES ('hello');",
  });
  // The app notices the outside change by itself (no reload).
  await expect(sidebarTable(app.page, "from_ai")).toBeVisible({ timeout: 10_000 });

  // A design proposed over MCP appears in the open schema designer.
  const { design } = JSON.parse(await assistant.call("get_schema", { database: "Sample shop" }));
  await assistant.call("set_design", {
    database: "Sample shop",
    version: design.version,
    draft: {
      tables: [
        {
          id: "ai1",
          name: "ai_plan",
          columns: [{ name: "id", type: "INTEGER", primaryKey: true }],
        },
      ],
    },
  });
  await goToPage(app.page, "Schema");
  await expect(app.page.locator('.react-flow__node[data-id="d:ai1"]')).toContainText("ai_plan", {
    timeout: 15_000,
  });

  await app.close();
  // Only the app opens the databases: while it is closed, calls say so and change nothing.
  const insert = (note: string) =>
    assistant.call("execute", {
      database: "Sample shop",
      sql: `INSERT INTO from_ai (note) VALUES ('${note}');`,
    });
  await expect(insert("while closed")).rejects.toThrow("Sequill isn't open");
  await expect(other.call("app_info")).rejects.toThrow("Sequill isn't open");

  app = await launch();
  await expect(app.page.getByRole("heading", { name: /Pick a table/ })).toBeVisible({
    timeout: 30_000,
  });
  // The same connections work again, without restarting the assistants.
  expect(await other.call("app_info")).toContain("Sample shop");
  await insert("after reopening");
  await openTable(app.page, "from_ai");
  await expectRowCount(app.page, 2);
});

test("a PostgreSQL schema keeps its types, enums, functions and triggers to design on", async ({
  launch,
}) => {
  const { page } = await launch();
  await getStarted(page);
  await goToPage(page, "Schema");
  await page.getByRole("button", { name: /^Database: / }).click();
  await page.getByRole("menuitem", { name: "Import a schema…" }).click();

  // First the database type, then (without the schema yet) how to get it, then the schema.
  const dialog = page.getByRole("dialog", { name: "Import a schema" });
  await dialog.getByRole("button", { name: "PostgreSQL" }).click();
  const step = page.getByRole("dialog", { name: "Import a PostgreSQL schema" });
  await step.getByRole("button", { name: /Get the schema/ }).click();
  await expect(step).toContainText("pg_get_functiondef");
  await step.getByRole("tab", { name: "In a terminal" }).click();
  await expect(step).toContainText("pg_dump --schema-only");
  await step.getByRole("button", { name: "Next" }).click();
  await step.getByRole("textbox", { name: "Paste the schema" }).fill(
    `CREATE TYPE public.mood AS ENUM ('sad', 'happy');
CREATE TABLE public.customer (id serial PRIMARY KEY, email varchar(255) NOT NULL UNIQUE);
CREATE TABLE public.ticket (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES public.customer(id) ON DELETE CASCADE,
  feeling public.mood NOT NULL,
  tags text[],
  total numeric(10,2) DEFAULT 0
);
CREATE FUNCTION public.stamp() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.tags := '{}'; RETURN NEW; END $$;
CREATE TRIGGER ticket_stamp BEFORE INSERT ON public.ticket FOR EACH ROW EXECUTE FUNCTION public.stamp();
CREATE VIEW public.sad_tickets AS SELECT * FROM public.ticket WHERE feeling = 'sad';
CREATE EXTENSION IF NOT EXISTS pgcrypto;`,
  );
  await step.getByRole("textbox", { name: "Database name" }).fill("Tickets (Postgres)");
  await step.getByRole("button", { name: "Import" }).click();

  // Only what has no place in a schema design is left out.
  await expect(page.getByText("Left out (no SQLite equivalent): CREATE EXTENSION")).toBeVisible();
  const ticket = page.locator('.react-flow__node[data-id="t:ticket"]');
  await expect(ticket).toContainText("mood");
  await expect(ticket).toContainText("TEXT[]");
  await expect(ticket).toContainText("NUMERIC(10,2)");
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Unsaved/ })).toHaveCount(0);

  // Each kind of object is a group that starts collapsed; open it to see what it holds.
  const objects = page.getByRole("listitem", { name: "Other objects" });
  for (const [group, holds] of [
    ["Enums", "mood"],
    ["Functions", "stamp"],
    ["Triggers", "on ticket"],
    ["Views", "sad_tickets"],
  ]) {
    const region = objects.getByRole("region", { name: group });
    await region.getByRole("button", { expanded: false }).click();
    await expect(region).toContainText(holds);
  }

  // An enum is designed like a table: change its values (one field each), review, save.
  const values = ["sad", "ok", "happy"];
  await objects.getByRole("button", { name: "Edit enum mood" }).click();
  const editor = page.getByRole("dialog", { name: "Enum mood" });
  await editor.getByRole("button", { name: "Add value" }).click();
  for (const [i, value] of ["ok", "sad", "happy"].entries()) {
    await editor.getByRole("textbox", { name: `Value ${i + 1}` }).fill(value);
  }
  // Drag "ok" below "sad". Escape first: it stops the drag, not the dialog.
  const dragOkDown = async () => {
    const box = (await editor.getByRole("button", { name: "Move ok", exact: true }).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 40, { steps: 4 });
  };
  await dragOkDown();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(editor.getByRole("textbox", { name: "Value 1" })).toHaveValue("ok");
  await dragOkDown();
  await page.mouse.up();
  await expect(editor.getByRole("textbox", { name: "Value 1" })).toHaveValue("sad");
  await editor.getByRole("button", { name: "Keep changes" }).click();
  await page.getByRole("button", { name: /^Unsaved/ }).click();
  const review = page.getByRole("alertdialog");
  await expect(review.getByRole("region", { name: "What changes" })).toContainText(
    'Enum "mood": values sad, ok, happy',
  );
  await review.getByRole("button", { name: "Save to database" }).click();
  await expect(page.getByRole("button", { name: /^Unsaved/ })).toHaveCount(0);
  await objects.getByRole("button", { name: "Edit enum mood" }).click();
  const saved = page.getByRole("dialog", { name: "Enum mood" });
  for (const [i, value] of values.entries()) {
    await expect(saved.getByRole("textbox", { name: `Value ${i + 1}` })).toHaveValue(value);
  }
});

test("stress: 4 assistant sessions write 200 rows at once while a person runs 200,000-row SQL", async ({
  launch,
  mcp,
}) => {
  const app = await launch();
  await getStarted(app.page);
  await trySample(app.page);
  await allowAssistants(app.page);

  const sessions = await Promise.all([mcp(), mcp(), mcp(), mcp()]);
  await sessions[0].call("execute", {
    database: "Sample shop",
    sql: "CREATE TABLE hits (id INTEGER PRIMARY KEY, who INTEGER NOT NULL, n INTEGER NOT NULL);",
  });

  // SQLite has one writer at a time and waits 5 s for it; a write that times out changes
  // nothing and says "database is locked", so an assistant retries it, as these do.
  const insert = async (assistant: McpClient, who: number, n: number) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await assistant.call("execute", {
          database: "Sample shop",
          sql: `INSERT INTO hits (who, n) VALUES (${who}, ${n});`,
        });
      } catch (error) {
        if (attempt >= 10 || !/database is locked/.test(String(error))) throw error;
      }
    }
  };
  const writes = sessions.flatMap((assistant, who) =>
    Array.from({ length: 50 }, (_, n) => insert(assistant, who, n)),
  );
  const big = runSql(
    app.page,
    `CREATE TABLE big (id INTEGER PRIMARY KEY, label TEXT);
WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 200000)
INSERT INTO big SELECT x, 'row ' || x FROM c;`,
  );
  await Promise.all([...writes, big]);
  await expectChanged(app.page, 200_000);

  const counted = JSON.parse(
    await sessions[1].call("query", {
      database: "Sample shop",
      // Every write landed exactly once: no losses, no duplicates from the retries.
      sql: "SELECT count(*), count(DISTINCT who || ':' || n) FROM hits",
    }),
  );
  expect(counted.rows).toEqual([[200, 200]]);

  await openTable(app.page, "hits");
  await expectRowCount(app.page, 200);
  await openTable(app.page, "big");
  await expectRowCount(app.page, 200_000);
  // The last page (250 rows a page) starts at row 199,751.
  await app.page.getByRole("button", { name: "Last page" }).click();
  await expect(app.page.getByRole("grid", { name: "big rows" })).toContainText("row 199751");
});
