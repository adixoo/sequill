//! The steps the CLI and the MCP server share when they work on databases for an agent or
//! the terminal. They take a `Store` the caller has already opened, so the MCP server's
//! access switch and "Allow changes" check (in `sequill-mcp`) always come first.

use rusqlite::limits::Limit;
use sequill_core::design::Draft;
use sequill_core::{CellValue, DbInfo, Error, NewMcpActivity, QueryResult, Result, Session, Store};
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::BTreeMap;

pub fn to_json<T: Serialize>(value: T) -> Value {
    serde_json::to_value(value).expect("results serialize")
}

/// One database opened for one command.
pub struct Opened {
    pub store: Store,
    pub info: DbInfo,
    pub session: Session,
    /// Starts the message logged when the bookkeeping after a write fails.
    log_prefix: &'static str,
}

impl Opened {
    /// Opens the database's file, read-only unless `writable`. ATTACH is turned off: a
    /// command works on the one database it names.
    pub fn open(
        store: Store,
        info: DbInfo,
        writable: bool,
        log_prefix: &'static str,
    ) -> Result<Self> {
        let path = store.path(&info.id)?;
        let session = if writable {
            Session::open_existing(&path)?
        } else {
            Session::open_read_only(&path)?
        };
        session
            .connection()
            .set_limit(Limit::SQLITE_LIMIT_ATTACHED, 0)?;
        Ok(Self {
            store,
            info,
            session,
            log_prefix,
        })
    }

    pub fn database(&self) -> Value {
        json!({ "id": self.info.id, "name": self.info.name })
    }

    /// Keeps the list's size and "last changed" current after a write. The write is already
    /// saved, so a failure here (such as a lock held by a long write) is only logged: reported
    /// as a failed call, the caller would retry and make the change twice.
    pub fn record_write(&self) {
        let recorded = self
            .session
            .size_bytes()
            .and_then(|size| self.store.record_write(&self.info.id, size));
        if let Err(error) = recorded {
            eprintln!(
                "{}: could not update the size of {}: {error}",
                self.log_prefix, self.info.name
            );
        }
    }

    /// Runs one read-only statement; a statement that would write (even one SQLite lets a
    /// read-only connection start, such as VACUUM INTO) is refused with `writes_message`.
    pub fn read_only_query(
        &self,
        sql: &str,
        params: &[CellValue],
        limit: Option<usize>,
        writes_message: &str,
    ) -> Result<QueryResult> {
        if !self.session.connection().prepare(sql)?.readonly() {
            return Err(Error::msg(writes_message));
        }
        self.session.query(sql, params, limit)
    }
}

/// Every SQLite database and every design of another database, as JSON entries.
pub fn list_entries(store: &Store) -> Result<(Vec<Value>, Vec<Value>)> {
    let mut databases = Vec::new();
    let mut designs = Vec::new();
    for d in store.list()? {
        // Designs of other databases: only the schema commands work on them.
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
    Ok((databases, designs))
}

/// The other database's type a `dialect` argument names; None for a SQLite database.
pub fn design_dialect(dialect: Option<&str>) -> Option<&str> {
    dialect
        .map(str::trim)
        .filter(|d| !d.is_empty() && !d.eq_ignore_ascii_case("sqlite"))
}

/// A new SQLite database (optionally run `seed_sql` in it), or with `dialect` (postgresql,
/// mysql, mssql, duckdb) an empty design for one.
pub fn create_database(
    store: &mut Store,
    name: &str,
    dialect: Option<&str>,
    seed_sql: Option<&str>,
) -> Result<Value> {
    let info = match design_dialect(dialect) {
        Some(d) => store.create_design(name, d)?,
        None => store.create(name, seed_sql)?,
    };
    Ok(json!({ "database": to_json(info) }))
}

/// Deletes a database Sequill keeps. A file opened in place only leaves the list.
pub fn delete_database(store: &mut Store, info: DbInfo) -> Result<Value> {
    store.delete(&info.id)?;
    match info.path {
        Some(path) => Ok(
            json!({ "removedFromList": { "id": info.id, "name": info.name, "fileKeptAt": path } }),
        ),
        None => Ok(json!({ "deleted": { "id": info.id, "name": info.name } })),
    }
}

/// Replaces a database's unsaved design if it is still at `version`. Existing tables and
/// columns must be named as they are in the database. `schema_hint` names where to read them
/// and `changed_message` is told when the save lost the race to another edit.
pub fn save_design(
    db: &Opened,
    version: i64,
    draft: &Draft,
    schema_hint: &str,
    changed_message: &str,
) -> Result<Value> {
    let tables: BTreeMap<String, Vec<String>> = db
        .session
        .schema()?
        .tables
        .into_iter()
        .map(|t| (t.name, t.columns.into_iter().map(|c| c.name).collect()))
        .collect();
    let unknown = draft.unknown_names(&tables);
    if !unknown.is_empty() {
        return Err(Error::msg(format!(
            "The database has no {}. Name existing tables and columns as they are now (see {schema_hint}); new tables go in \"tables\".",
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
    match db
        .store
        .save_design(&db.info.id, &to_json(draft), version)?
    {
        Some(version) => Ok(json!({ "database": db.database(), "version": version })),
        None => Err(Error::msg(changed_message)),
    }
}

/// Adds one call to the activity history the app lists. The database is named as the user
/// knows it when it can be found.
pub fn record_activity(
    store: &Store,
    tool: &str,
    database: Option<&str>,
    sql: Option<String>,
    details: Option<String>,
    ok: bool,
    message: Option<String>,
) -> Result<()> {
    let found = database.and_then(|name| store.resolve_any(name).ok());
    store.record_mcp_activity(&NewMcpActivity {
        tool: tool.to_owned(),
        database_id: found.as_ref().map(|d| d.id.clone()),
        database_name: found
            .map(|d| d.name)
            .or_else(|| database.map(str::to_owned)),
        sql,
        details,
        ok,
        message,
    })
}
