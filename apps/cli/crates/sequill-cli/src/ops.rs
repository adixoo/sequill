//! What each data command does, as plain functions over the data folder that return the JSON
//! the CLI prints. They open the database files themselves, so they work whether or not the
//! web server runs; the server's watcher shows their changes in the open UI.
//!
//! Ported from the desktop app's MCP tools (`sequill-mcp/src/tools`) without the MCP switches:
//! whoever can run the CLI may read and change everything.

use rusqlite::limits::Limit;
use sequill_core::design::Draft;
use sequill_core::dialects::{self, Target};
use sequill_core::filter::{Filter, FilterMatch};
use sequill_core::rows::{Sort, table_columns};
use sequill_core::split::split_statements;
use sequill_core::sql_objects::objects_sql;
use sequill_core::{CellValue, DbInfo, Error, NewMcpActivity, Result, Row, Session, Store};
use serde::Serialize;
use serde_json::{Value, json};
use std::path::Path;

/// Rows a query returns unless the caller asks for another limit.
pub const DEFAULT_MAX_ROWS: usize = 200;

pub const QUERY_WRITES_MESSAGE: &str =
    "query only reads, and this statement would change something. Use exec for changes.";

/// Told when a design save lost the race to another edit.
pub const DESIGN_CHANGED_MESSAGE: &str = "The design changed since you read it (in the web UI, the desktop app or by another agent), so nothing was saved. Run `sequill-cli schema` again and apply your changes to that version.";

fn to_json<T: Serialize>(value: T) -> Value {
    serde_json::to_value(value).expect("results serialize")
}

/// One database opened for one command.
struct Opened {
    store: Store,
    info: DbInfo,
    session: Session,
}

impl Opened {
    fn database(&self) -> Value {
        json!({ "id": self.info.id, "name": self.info.name })
    }

    /// Keeps the list's size and "last changed" current after a write. The write is already
    /// saved, so a failure here is only logged: an error would make the caller retry it.
    fn record_write(&self) {
        let recorded = self
            .session
            .size_bytes()
            .and_then(|size| self.store.record_write(&self.info.id, size));
        if let Err(error) = recorded {
            eprintln!(
                "sequill-cli: could not update the size of {}: {error}",
                self.info.name
            );
        }
    }
}

/// Opens a SQLite database (not a design of another database) by id or name.
fn open_db(dir: &Path, database: &str, writable: bool) -> Result<Opened> {
    let store = Store::open_shared(dir)?;
    let info = store.resolve(database)?;
    open_session(store, info, writable)
}

/// Opens a database, or a design of another database, read-only: for schema commands.
fn open_design(dir: &Path, database: &str) -> Result<Opened> {
    let store = Store::open_shared(dir)?;
    let info = store.resolve_any(database)?;
    open_session(store, info, false)
}

fn open_session(store: Store, info: DbInfo, writable: bool) -> Result<Opened> {
    let path = store.path(&info.id)?;
    let session = if writable {
        Session::open_existing(&path)?
    } else {
        Session::open_read_only(&path)?
    };
    // A command works on the one database it names.
    session
        .connection()
        .set_limit(Limit::SQLITE_LIMIT_ATTACHED, 0)?;
    Ok(Opened {
        store,
        info,
        session,
    })
}

/// Every SQLite database and every design of another database.
pub fn list(dir: &Path) -> Result<Value> {
    let store = Store::open_shared(dir)?;
    let mut databases = Vec::new();
    let mut designs = Vec::new();
    for d in store.list()? {
        if let Some(dialect) = d.dialect {
            designs.push(json!({ "id": d.id, "name": d.name, "dialect": dialect, "updatedAt": d.updated_at }));
            continue;
        }
        let mut entry = json!({ "id": d.id, "name": d.name, "sizeBytes": d.size_bytes, "updatedAt": d.updated_at });
        // A file opened in place: changes are made to that file.
        if let Some(path) = d.path {
            entry["file"] = json!(path);
        }
        databases.push(entry);
    }
    Ok(json!({ "databases": databases, "designs": designs }))
}

/// A new SQLite database (optionally run `seed_sql` in it), or with `dialect` (postgresql,
/// mysql, mssql, duckdb) an empty design for one.
pub fn create(
    dir: &Path,
    name: &str,
    dialect: Option<&str>,
    seed_sql: Option<&str>,
) -> Result<Value> {
    let mut store = Store::open_shared(dir)?;
    let info = match dialect.map(str::trim) {
        Some(d) if !d.is_empty() && !d.eq_ignore_ascii_case("sqlite") => {
            if seed_sql.is_some() {
                return Err(Error::msg("--seed works only for SQLite databases"));
            }
            store.create_design(name, d)?
        }
        _ => store.create(name, seed_sql)?,
    };
    Ok(json!({ "database": to_json(info) }))
}

pub fn rename(dir: &Path, database: &str, name: &str) -> Result<Value> {
    let mut store = Store::open_shared(dir)?;
    let info = store.resolve_any(database)?;
    Ok(json!({ "database": to_json(store.rename(&info.id, name)?) }))
}

/// Deletes a database Sequill keeps. A file opened in place only leaves the list.
pub fn delete(dir: &Path, database: &str) -> Result<Value> {
    let mut store = Store::open_shared(dir)?;
    let info = store.resolve_any(database)?;
    store.delete(&info.id)?;
    match info.path {
        Some(path) => Ok(
            json!({ "removedFromList": { "id": info.id, "name": info.name, "fileKeptAt": path } }),
        ),
        None => Ok(json!({ "deleted": { "id": info.id, "name": info.name } })),
    }
}

/// Adds a SQLite file to the list, edited where it is (no copy).
pub fn open(dir: &Path, path: &Path) -> Result<Value> {
    let mut store = Store::open_shared(dir)?;
    Ok(json!({ "database": to_json(store.link(path)?) }))
}

/// Runs one read-only statement; a statement that would write is refused before it runs.
pub fn query(
    dir: &Path,
    database: &str,
    sql: &str,
    params: &[CellValue],
    max_rows: Option<usize>,
) -> Result<Value> {
    let db = open_db(dir, database, false)?;
    if !db.session.connection().prepare(sql)?.readonly() {
        return Err(Error::msg(QUERY_WRITES_MESSAGE));
    }
    let limit = max_rows.unwrap_or(DEFAULT_MAX_ROWS);
    let mut result = to_json(db.session.query(sql, params, Some(limit))?);
    result["database"] = db.database();
    Ok(result)
}

/// Runs a script as one transaction: all of it, or none of it. Each statement reports its
/// rows (at most `max_rows`) and how many rows it changed.
pub fn exec(dir: &Path, database: &str, script: &str, max_rows: Option<usize>) -> Result<Value> {
    let db = open_db(dir, database, true)?;
    let limit = max_rows.unwrap_or(DEFAULT_MAX_ROWS);
    let conn = db.session.connection();
    conn.execute_batch("BEGIN IMMEDIATE")?;
    let mut statements = Vec::new();
    for (number, sql) in split_statements(script).into_iter().enumerate() {
        match db.session.query(&sql, &[], Some(limit)) {
            Ok(result) => {
                let mut statement = to_json(result);
                statement["sql"] = json!(sql);
                statements.push(statement);
            }
            Err(error) => {
                // A statement such as COMMIT may already have ended the transaction.
                if !conn.is_autocommit() {
                    conn.execute_batch("ROLLBACK")?;
                }
                return Err(Error::msg(format!(
                    "Nothing was changed. Statement {} ({sql}) failed: {error}",
                    number + 1
                )));
            }
        }
    }
    if conn.is_autocommit() {
        return Err(Error::msg(
            "The script ended the transaction itself (COMMIT or ROLLBACK). Leave those out: exec runs the whole script as one transaction.",
        ));
    }
    conn.execute_batch("COMMIT")?;
    db.record_write();
    Ok(json!({ "database": db.database(), "statements": statements }))
}

/// Tables, views, indexes and triggers with their SQL and columns, and the schema designer's
/// unsaved design (with its version, for `design_set`).
pub fn schema(dir: &Path, database: &str) -> Result<Value> {
    let db = open_design(dir, database)?;
    let schema = db.session.schema()?;
    let design = db.store.design(&db.info.id)?;
    let mut result = to_json(&schema);
    result["database"] = db.database();
    result["design"] = json!({ "version": design.version, "draft": design.draft });
    Ok(result)
}

/// Replaces a database's unsaved design if it is still at `version`. The database itself is
/// not changed: the user reviews and saves the design in the web UI.
pub fn design_set(dir: &Path, database: &str, version: i64, draft: &Draft) -> Result<Value> {
    let db = open_design(dir, database)?;
    let tables = db
        .session
        .schema()?
        .tables
        .into_iter()
        .map(|t| (t.name, t.columns.into_iter().map(|c| c.name).collect()))
        .collect();
    let unknown = draft.unknown_names(&tables);
    if !unknown.is_empty() {
        return Err(Error::msg(format!(
            "The database has no {}. Name existing tables and columns as they are now (see `sequill-cli schema`); new tables go in \"tables\".",
            unknown.join(", ")
        )));
    }
    let bad = draft.bad_colors();
    if !bad.is_empty() {
        return Err(Error::msg(format!(
            "Not a table color: {}. Use {} or \"#rrggbb\".",
            bad.join(", "),
            sequill_core::design::TABLE_COLORS.join(", ")
        )));
    }
    let draft = to_json(draft);
    match db.store.save_design(&db.info.id, &draft, version)? {
        Some(version) => Ok(json!({ "database": db.database(), "version": version })),
        None => Err(Error::msg(DESIGN_CHANGED_MESSAGE)),
    }
}

/// The database as a SQL script (schema and rows).
pub fn dump(dir: &Path, database: &str) -> Result<String> {
    open_db(dir, database, false)?.session.dump()
}

/// A consistent copy of the database file.
pub fn export_file(dir: &Path, database: &str) -> Result<Vec<u8>> {
    let mut store = Store::open_shared(dir)?;
    let info = store.resolve(database)?;
    store.export(&info.id)
}

/// A new database with the structure (no rows) of a SQLite file or of another database's
/// schema script (`dialect`: postgresql, mysql, mssql, duckdb, sqlite or generic).
pub fn import_schema(dir: &Path, name: &str, dialect: &str, bytes: &[u8]) -> Result<Value> {
    Ok(to_json(
        Store::open_shared(dir)?.import_schema(name, dialect, bytes)?,
    ))
}

/// A database's or design's schema as CREATE statements for `target`.
pub fn export_schema(dir: &Path, database: &str, target: &str) -> Result<String> {
    let target: Target = serde_json::from_value(json!(target.to_lowercase())).map_err(|_| {
        Error::msg(format!(
            "Unknown target {target}; use sqlite, postgresql, mysql, mssql or duckdb"
        ))
    })?;
    let schema = open_design(dir, database)?.session.schema()?;
    let mut statements: Vec<String> = schema
        .tables
        .iter()
        .chain(&schema.views)
        .filter_map(|r| r.sql.clone())
        .chain(
            schema
                .indexes
                .iter()
                .chain(&schema.triggers)
                .filter_map(|o| o.sql.clone()),
        )
        .collect();
    if let Some(dialect) = &schema.dialect {
        statements.push(objects_sql(dialect, &schema.objects));
    }
    dialects::export_schema(&statements, target)
}

/// File formats for row import and export.
#[derive(Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum)]
pub enum Format {
    Csv,
    Json,
}

impl Format {
    /// The format a file's extension names; CSV otherwise.
    pub fn of(path: &Path) -> Self {
        match path.extension().and_then(|e| e.to_str()) {
            Some(e) if e.eq_ignore_ascii_case("json") => Self::Json,
            _ => Self::Csv,
        }
    }
}

/// Header and rows of a CSV file (empty fields become NULL) or a JSON array of objects (keys
/// of the first object are the columns).
fn read_rows(bytes: &[u8], format: Format) -> Result<(Vec<String>, Vec<Row>)> {
    match format {
        Format::Csv => {
            let mut reader = csv::Reader::from_reader(bytes);
            let headers = reader
                .headers()
                .map_err(|e| Error::msg(format!("Unreadable CSV: {e}")))?
                .iter()
                .map(str::to_owned)
                .collect();
            let mut rows = Vec::new();
            for record in reader.records() {
                let record = record.map_err(|e| Error::msg(format!("Unreadable CSV: {e}")))?;
                rows.push(
                    record
                        .iter()
                        .map(|v| {
                            if v.is_empty() {
                                CellValue::Null
                            } else {
                                CellValue::Text(v.to_owned())
                            }
                        })
                        .collect(),
                );
            }
            Ok((headers, rows))
        }
        Format::Json => {
            let items: Vec<serde_json::Map<String, Value>> = serde_json::from_slice(bytes)
                .map_err(|e| Error::msg(format!("Expected a JSON array of objects: {e}")))?;
            let columns: Vec<String> = items
                .first()
                .map(|o| o.keys().cloned().collect())
                .unwrap_or_default();
            let rows = items
                .iter()
                .map(|item| columns.iter().map(|c| json_cell(item.get(c))).collect())
                .collect();
            Ok((columns, rows))
        }
    }
}

fn json_cell(value: Option<&Value>) -> CellValue {
    match value {
        None | Some(Value::Null) => CellValue::Null,
        Some(Value::Bool(b)) => CellValue::Integer(i64::from(*b)),
        Some(Value::Number(n)) => n
            .as_i64()
            .map(CellValue::Integer)
            .unwrap_or_else(|| CellValue::Real(n.as_f64().unwrap_or(f64::NAN))),
        Some(Value::String(s)) => CellValue::Text(s.clone()),
        Some(other) => CellValue::Text(other.to_string()),
    }
}

/// Adds the rows of a CSV or JSON file to an existing table, matching columns by name, in one
/// transaction. SQLite's column types convert numeric text.
pub fn import_rows(
    dir: &Path,
    database: &str,
    table: &str,
    bytes: &[u8],
    format: Format,
) -> Result<Value> {
    let db = open_db(dir, database, true)?;
    let existing = table_columns(&db.session, table)?;
    let (columns, rows) = read_rows(bytes, format)?;
    if columns.is_empty() {
        return Err(Error::msg("The file has no columns"));
    }
    if let Some(bad) = columns.iter().find(|c| !existing.contains(c)) {
        return Err(Error::msg(format!(
            "{table} has no column {bad}; its columns are {}",
            existing.join(", ")
        )));
    }
    let quote = sequill_core::dump::quote_ident;
    let sql = format!(
        "INSERT INTO {} ({}) VALUES ({})",
        quote(table),
        columns
            .iter()
            .map(|c| quote(c))
            .collect::<Vec<_>>()
            .join(", "),
        vec!["?"; columns.len()].join(", ")
    );
    let inserted = db.session.insert_many(&sql, &rows)?;
    db.record_write();
    Ok(json!({ "database": db.database(), "table": table, "inserted": inserted }))
}

/// The rows of a read-only query as CSV or JSON text (every row, no limit).
pub fn export_rows(dir: &Path, database: &str, sql: &str, format: Format) -> Result<String> {
    let db = open_db(dir, database, false)?;
    if !db.session.connection().prepare(sql)?.readonly() {
        return Err(Error::msg(QUERY_WRITES_MESSAGE));
    }
    let result = db.session.query(sql, &[], None)?;
    match format {
        Format::Json => {
            let rows: Vec<Value> = result
                .rows
                .iter()
                .map(|row| {
                    let object = result
                        .columns
                        .iter()
                        .cloned()
                        .zip(row.iter().map(to_json))
                        .collect();
                    Value::Object(object)
                })
                .collect();
            Ok(serde_json::to_string_pretty(&rows).expect("rows serialize"))
        }
        Format::Csv => {
            let mut writer = csv::Writer::from_writer(Vec::new());
            let csv_error = |e: csv::Error| Error::msg(e.to_string());
            writer.write_record(&result.columns).map_err(csv_error)?;
            for row in &result.rows {
                writer
                    .write_record(row.iter().map(csv_field))
                    .map_err(csv_error)?;
            }
            let bytes = writer.into_inner().map_err(|e| Error::msg(e.to_string()))?;
            Ok(String::from_utf8_lossy(&bytes).into_owned())
        }
    }
}

fn csv_field(cell: &CellValue) -> String {
    match cell {
        CellValue::Null => String::new(),
        CellValue::Integer(i) => i.to_string(),
        CellValue::Real(f) => f.to_string(),
        CellValue::Text(t) => t.clone(),
        // The same tagged form the JSON output uses ({"$blob": "<base64>"}).
        CellValue::Blob(_) => to_json(cell).to_string(),
    }
}

/// What agents did through the CLI, newest first (shared with the desktop app's MCP history).
pub fn activity(dir: &Path, limit: usize) -> Result<Value> {
    Ok(json!({ "activity": to_json(Store::open_shared(dir)?.mcp_activity(limit)?) }))
}

pub fn clear_activity(dir: &Path) -> Result<Value> {
    Store::open_shared(dir)?.clear_mcp_activity()?;
    Ok(json!({ "cleared": true }))
}

/// Adds one command to the activity history the UI lists. The database is named as the user
/// knows it when it can be found.
pub fn record(
    dir: &Path,
    tool: &str,
    database: Option<&str>,
    sql: Option<&str>,
    details: Option<Value>,
    outcome: std::result::Result<(), String>,
) {
    let recorded = Store::open_shared(dir).and_then(|store| {
        let found = database.and_then(|name| store.resolve_any(name).ok());
        store.record_mcp_activity(&NewMcpActivity {
            tool: tool.to_owned(),
            database_id: found.as_ref().map(|d| d.id.clone()),
            database_name: found
                .map(|d| d.name)
                .or_else(|| database.map(str::to_owned)),
            sql: sql.map(str::to_owned),
            details: details.map(|d| d.to_string()),
            ok: outcome.is_ok(),
            message: outcome.err(),
        })
    });
    if let Err(error) = recorded {
        eprintln!("sequill-cli: could not record the command in the activity history: {error}");
    }
}

/// What to show in the web UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, clap::ValueEnum)]
#[serde(rename_all = "snake_case")]
pub enum ShowView {
    /// The editor page on the database.
    Editor,
    /// A table or view, with optional filters, search and sort.
    Table,
    /// A new query tab with the SQL in it (not run).
    Query,
    /// The schema page (diagram and designer).
    Schema,
}

/// What `show` is asked to show.
pub struct ShowArgs {
    pub database: String,
    pub view: ShowView,
    pub table: Option<String>,
    pub filters: Vec<Filter>,
    pub matching: FilterMatch,
    pub search: Option<String>,
    pub sort: Vec<Sort>,
    pub sql: Option<String>,
}

/// The request the UI receives (`src/app/mcp-requests.tsx` reads it), after checking that
/// the database, table and columns exist.
pub fn show_request(dir: &Path, args: &ShowArgs) -> Result<Value> {
    let view = args.view;
    let db = if view == ShowView::Schema {
        open_design(dir, &args.database)?
    } else {
        open_db(dir, &args.database, false)?
    };
    let table = args.table.as_deref();
    let sql = args.sql.as_deref();
    match view {
        ShowView::Table => {
            let table = table.ok_or_else(|| Error::msg("view table needs --table"))?;
            let columns = table_columns(&db.session, table)?;
            let used = args
                .filters
                .iter()
                .map(|f| &f.column)
                .chain(args.sort.iter().map(|s| &s.column));
            if let Some(bad) = used.into_iter().find(|c| !columns.contains(c)) {
                return Err(Error::msg(format!("Unknown column: {bad}")));
            }
        }
        ShowView::Query if sql.is_none_or(|s| s.trim().is_empty()) => {
            return Err(Error::msg("view query needs --sql"));
        }
        ShowView::Editor | ShowView::Query | ShowView::Schema => {}
    }
    let is_table = view == ShowView::Table;
    let mut request = json!({
        "databaseId": db.info.id,
        "view": view,
        "filters": if is_table { to_json(&args.filters) } else { json!([]) },
        "match": args.matching,
        "search": args.search.as_deref().unwrap_or(""),
        "sort": if is_table { to_json(&args.sort) } else { json!([]) },
    });
    if is_table {
        request["table"] = json!(table);
    }
    if view == ShowView::Query {
        request["sql"] = json!(sql);
    }
    Ok(json!({ "database": db.database(), "request": request }))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A data folder with one "Shop" database; returns the folder and its id.
    pub fn store_with_shop() -> (tempfile::TempDir, String) {
        let dir = tempfile::tempdir().unwrap();
        let mut store = Store::open(dir.path()).unwrap();
        let shop = store
            .create(
                "Shop",
                Some(
                    "CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT);
                     INSERT INTO customer (name, city) VALUES ('Asha', 'Delhi'), ('Ravi', 'Pune'), ('Meera', 'Delhi');",
                ),
            )
            .unwrap();
        (dir, shop.id)
    }

    fn count(dir: &Path) -> i64 {
        let result = query(dir, "shop", "SELECT count(*) AS n FROM customer", &[], None).unwrap();
        result["rows"][0][0].as_i64().unwrap()
    }

    #[test]
    fn query_reads_and_refuses_writes() {
        let (dir, _) = store_with_shop();
        let result = query(
            dir.path(),
            "Shop",
            "SELECT name FROM customer WHERE city = ?",
            &[CellValue::Text("Delhi".into())],
            Some(1),
        )
        .unwrap();
        assert_eq!(result["rows"][0][0], "Asha");
        assert_eq!(result["truncated"], true);
        let error = query(dir.path(), "Shop", "DELETE FROM customer", &[], None).unwrap_err();
        assert_eq!(error.to_string(), QUERY_WRITES_MESSAGE);
        assert_eq!(count(dir.path()), 3);
    }

    #[test]
    fn exec_is_all_or_nothing() {
        let (dir, _) = store_with_shop();
        let done = exec(
            dir.path(),
            "shop",
            "INSERT INTO customer (name) VALUES ('Zoya'); SELECT count(*) FROM customer;",
            None,
        )
        .unwrap();
        assert_eq!(done["statements"][0]["changes"], 1);
        assert_eq!(done["statements"][1]["rows"][0][0], 4);

        let failed = exec(
            dir.path(),
            "shop",
            "DELETE FROM customer; INSERT INTO nope VALUES (1);",
            None,
        )
        .unwrap_err();
        assert!(
            failed
                .to_string()
                .starts_with("Nothing was changed. Statement 2"),
            "{failed}"
        );
        assert_eq!(count(dir.path()), 4);

        let ended = exec(dir.path(), "shop", "DELETE FROM customer; COMMIT;", None).unwrap_err();
        assert!(ended.to_string().contains("COMMIT"), "{ended}");
    }

    #[test]
    fn manages_databases() {
        let (dir, _) = store_with_shop();
        let created = create(dir.path(), "Notes", None, Some("CREATE TABLE n(t)")).unwrap();
        assert_eq!(created["database"]["name"], "Notes");
        rename(dir.path(), "notes", "Journal").unwrap();
        create(dir.path(), "Pg", Some("postgresql"), None).unwrap();
        let listed = list(dir.path()).unwrap();
        assert_eq!(listed["databases"].as_array().unwrap().len(), 2);
        assert_eq!(listed["designs"][0]["dialect"], "postgresql");
        assert!(create(dir.path(), "X", Some("postgresql"), Some("SELECT 1")).is_err());
        delete(dir.path(), "Journal").unwrap();
        assert!(delete(dir.path(), "Journal").is_err());
    }

    #[test]
    fn opening_a_file_in_place_never_deletes_it() {
        let (dir, _) = store_with_shop();
        let outside = tempfile::tempdir().unwrap();
        let file = outside.path().join("mine.db");
        Session::open(&file)
            .unwrap()
            .connection()
            .execute_batch("CREATE TABLE t(a)")
            .unwrap();
        let opened = open(dir.path(), &file).unwrap();
        assert!(opened["database"]["path"].is_string());
        let removed = delete(dir.path(), "mine").unwrap();
        assert!(removed["removedFromList"]["fileKeptAt"].is_string());
        assert!(file.exists());
    }

    #[test]
    fn imports_and_exports_rows() {
        let (dir, _) = store_with_shop();
        let csv = b"name,city\nZoya,Goa\nAmir,\n";
        let done = import_rows(dir.path(), "shop", "customer", csv, Format::Csv).unwrap();
        assert_eq!(done["inserted"], 2);
        let json = br#"[{"name": "Kiran", "city": "Agra"}]"#;
        import_rows(dir.path(), "shop", "customer", json, Format::Json).unwrap();
        assert_eq!(count(dir.path()), 6);
        assert!(import_rows(dir.path(), "shop", "customer", b"ghost\n1\n", Format::Csv).is_err());
        assert_eq!(count(dir.path()), 6, "a bad file adds nothing");

        let out = export_rows(
            dir.path(),
            "shop",
            "SELECT name, city FROM customer WHERE name = 'Amir'",
            Format::Csv,
        )
        .unwrap();
        assert_eq!(out.replace("\r\n", "\n"), "name,city\nAmir,\n");
        let out = export_rows(
            dir.path(),
            "shop",
            "SELECT name FROM customer WHERE name = 'Kiran'",
            Format::Json,
        )
        .unwrap();
        assert_eq!(
            serde_json::from_str::<Value>(&out).unwrap(),
            json!([{ "name": "Kiran" }])
        );
    }

    #[test]
    fn edits_the_design_over_the_version_it_read() {
        let (dir, _) = store_with_shop();
        let read = schema(dir.path(), "Shop").unwrap();
        assert_eq!(read["design"]["version"], 0);
        assert_eq!(read["tables"][0]["name"], "customer");
        let draft: Draft =
            serde_json::from_value(json!({ "renamedTables": { "customer": "client" } })).unwrap();
        assert_eq!(
            design_set(dir.path(), "Shop", 0, &draft).unwrap()["version"],
            1
        );
        let stale = design_set(dir.path(), "Shop", 0, &Draft::default()).unwrap_err();
        assert_eq!(stale.to_string(), DESIGN_CHANGED_MESSAGE);
        let ghost: Draft = serde_json::from_value(json!({ "droppedTables": ["ghost"] })).unwrap();
        assert!(design_set(dir.path(), "Shop", 1, &ghost).is_err());
    }

    #[test]
    fn exports_a_schema_for_another_database() {
        let (dir, _) = store_with_shop();
        let sql = export_schema(dir.path(), "Shop", "PostgreSQL").unwrap();
        assert!(sql.contains("CREATE TABLE"), "{sql}");
        assert!(export_schema(dir.path(), "Shop", "oracle").is_err());
    }

    #[test]
    fn checks_what_show_asks_for() {
        let (dir, id) = store_with_shop();
        let args = |view, table: Option<&str>, sql: Option<&str>| ShowArgs {
            database: "shop".into(),
            view,
            table: table.map(str::to_owned),
            filters: Vec::new(),
            matching: FilterMatch::All,
            search: None,
            sort: vec![Sort {
                column: "name".into(),
                desc: true,
            }],
            sql: sql.map(str::to_owned),
        };
        let shown =
            show_request(dir.path(), &args(ShowView::Table, Some("customer"), None)).unwrap();
        assert_eq!(shown["request"]["databaseId"], id.as_str());
        assert_eq!(shown["request"]["sort"][0]["desc"], true);
        assert!(show_request(dir.path(), &args(ShowView::Table, Some("nope"), None)).is_err());
        assert!(show_request(dir.path(), &args(ShowView::Query, None, Some(" "))).is_err());
        let query =
            show_request(dir.path(), &args(ShowView::Query, None, Some("SELECT 1"))).unwrap();
        assert_eq!(query["request"]["sort"], json!([]));
    }

    #[test]
    fn records_activity() {
        let (dir, _) = store_with_shop();
        record(
            dir.path(),
            "query",
            Some("shop"),
            Some("SELECT 1"),
            None,
            Ok(()),
        );
        record(
            dir.path(),
            "execute",
            Some("ghost"),
            None,
            None,
            Err("No database".into()),
        );
        let listed = activity(dir.path(), 10).unwrap();
        assert_eq!(listed["activity"][0]["ok"], false);
        assert_eq!(listed["activity"][1]["databaseName"], "Shop");
        clear_activity(dir.path()).unwrap();
        assert_eq!(activity(dir.path(), 10).unwrap()["activity"], json!([]));
    }
}
