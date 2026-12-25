//! The UI's backend commands that do more than call the store, one function each, shared by
//! the desktop app's Tauri commands and the CLI's web server so both behave the same. The
//! React client is `packages/ui/src/lib/native-backend.ts`; each app only adds its transport.

use percent_encoding::percent_decode_str;
use sequill_core::{
    CellValue, DbInfo, ImportedSchema, QueryResult, Result, Row, Schema, SqlStatement,
    StatementResult, Store,
};
use serde::Serialize;
use serde_json::{Value, json};

/// Header carrying an imported file's name (percent-encoded), next to its raw bytes.
pub const NAME_HEADER: &str = "x-sequill-name";
/// Header carrying an imported script's database, such as "postgresql".
pub const DIALECT_HEADER: &str = "x-sequill-dialect";

/// A percent-encoded header's text, if it is not blank.
pub fn header_text(raw: &str) -> Option<String> {
    Some(percent_decode_str(raw).decode_utf8_lossy().into_owned()).filter(|v| !v.trim().is_empty())
}

/// A new database with the structure of a SQLite file or a SQL script (the raw body), not
/// linked to it. The headers' texts (`header_text`) are the name and the script's database.
pub fn import_schema(
    s: &mut Store,
    name: Option<String>,
    dialect: Option<String>,
    bytes: &[u8],
) -> Result<ImportedSchema> {
    let name = name.unwrap_or_else(|| "Untitled".into());
    let dialect = dialect.unwrap_or_else(|| "generic".into());
    s.import_schema(&name, &dialect, bytes)
}

/// A database's info and schema, as `open_database` answers.
#[derive(Serialize)]
pub struct Opened {
    info: DbInfo,
    schema: Schema,
}

pub fn open_database(s: &mut Store, id: &str) -> Result<Opened> {
    let schema = s.session(id)?.schema()?;
    Ok(Opened {
        info: s.info(id)?,
        schema,
    })
}

pub fn query(
    s: &mut Store,
    id: &str,
    sql: &str,
    params: &[CellValue],
    limit: Option<usize>,
) -> Result<QueryResult> {
    let result = s.session(id)?.query(sql, params, limit)?;
    if result.changes > 0 {
        s.touch();
    }
    Ok(result)
}

pub fn exec_script(
    s: &mut Store,
    id: &str,
    sql: &str,
    row_limit: usize,
) -> Result<Vec<StatementResult>> {
    let results = s.session(id)?.exec_script(sql, row_limit);
    s.touch();
    Ok(results)
}

pub fn transaction(s: &mut Store, id: &str, statements: &[SqlStatement]) -> Result<u64> {
    let changes = s.session(id)?.transaction(statements)?;
    s.touch();
    Ok(changes)
}

pub fn insert_many(s: &mut Store, id: &str, sql: &str, rows: &[Row]) -> Result<u64> {
    let inserted = s.session(id)?.insert_many(sql, rows)?;
    s.touch();
    Ok(inserted)
}

/// What the window shows, for assistants asking over MCP (`app_info`): its page ("editor"
/// or "schema", whatever else is the editor) and database.
pub fn ui_state(page: &str, database_id: Option<String>) -> Value {
    let page = if page == "schema" { "schema" } else { "editor" };
    json!({ "page": page, "databaseId": database_id })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_percent_encoded_headers() {
        assert_eq!(
            header_text("My%20Shop%E2%9C%93").as_deref(),
            Some("My Shop✓")
        );
        assert_eq!(header_text("  "), None);
    }

    #[test]
    fn a_saved_write_succeeds_while_another_process_holds_the_catalog() {
        let dir = tempfile::tempdir().unwrap();
        let mut store = Store::open(dir.path()).unwrap();
        let id = store.create("Shop", Some("CREATE TABLE t(a)")).unwrap().id;
        let other = rusqlite::Connection::open(dir.path().join("catalog.sqlite3")).unwrap();
        other.execute_batch("BEGIN IMMEDIATE").unwrap();
        let rows = vec![vec![CellValue::Integer(1)]];
        let inserted = insert_many(&mut store, &id, "INSERT INTO t VALUES (?)", &rows);
        assert_eq!(inserted.unwrap(), 1);
    }

    #[test]
    fn a_change_made_through_a_command_touches_the_list() {
        let dir = tempfile::tempdir().unwrap();
        let mut store = Store::open(dir.path()).unwrap();
        let id = store.create("Shop", Some("CREATE TABLE t(a)")).unwrap().id;
        let read = query(&mut store, &id, "SELECT 1", &[], None).unwrap();
        assert_eq!(read.changes, 0);
        let wrote = query(&mut store, &id, "INSERT INTO t VALUES (1)", &[], None).unwrap();
        assert_eq!(wrote.changes, 1);
        assert_eq!(open_database(&mut store, &id).unwrap().info.name, "Shop");
        assert_eq!(ui_state("other", None)["page"], "editor");
        assert_eq!(ui_state("schema", Some("x".into()))["databaseId"], "x");
    }
}
