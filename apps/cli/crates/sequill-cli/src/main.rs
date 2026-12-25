//! `sequill-cli`: Sequill's SQLite databases from the command line. Every command prints JSON
//! on stdout (errors as {"error": …} on stderr, exit code 1), so AI agents can drive it; the
//! web UI (`start`, then `ui`) is for people. Run `sequill-cli guide` for the full manual.

mod daemon;
mod ops;
mod server;
mod update;

use clap::{Parser, Subcommand};
use ops::{Format, ShowArgs, ShowView};
use sequill_core::CellValue;
use sequill_core::filter::{Filter, FilterMatch};
use sequill_core::rows::Sort;
use serde_json::{Value, json};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

/// The manual for agents, printed by `guide` and installed by `install-skill`.
const SKILL: &str = include_str!("../../../skills/sequill-cli/SKILL.md");

/// Agents `install-skill --agent` knows: name, home folder, and the folder whose `skills` it
/// reads, both in the user's home. Checked against each agent's docs in December 2026.
const AGENTS: [(&str, &str, &str); 5] = [
    ("claude", ".claude", ".claude"),
    // Codex reads user skills from ~/.agents/skills (developers.openai.com/codex/skills).
    ("codex", ".codex", ".agents"),
    ("gemini", ".gemini", ".gemini"),
    ("cursor", ".cursor", ".cursor"),
    ("agents", ".agents", ".agents"),
];

#[derive(Parser)]
#[command(
    name = "sequill-cli",
    version,
    about = "Sequill's SQLite databases for people (web UI) and AI agents (JSON CLI). Run `sequill-cli guide` for the full manual."
)]
struct Cli {
    /// The data folder (default: the Sequill desktop app's, or $SEQUILL_DATA_DIR).
    #[arg(long, global = true, value_name = "PATH")]
    data_dir: Option<PathBuf>,
    /// Indent JSON output for people.
    #[arg(long, global = true)]
    pretty: bool,
    #[command(subcommand)]
    command: Cmd,
}

#[derive(Subcommand)]
enum Cmd {
    /// Versions of the CLI and SQLite, and the data folder.
    Version,
    /// About sequill-cli: version, what it is, and every command with its usage.
    Info,
    /// Whether the web server runs: pid, port, URL, version, uptime, open tabs.
    Status,
    /// Start the web server in the background (it runs until `stop`).
    Start {
        #[arg(long, default_value_t = daemon::DEFAULT_PORT)]
        port: u16,
    },
    /// Stop the web server.
    Stop,
    /// Stop the web server, then start it again.
    Restart {
        #[arg(long, default_value_t = daemon::DEFAULT_PORT)]
        port: u16,
    },
    /// Update sequill-cli to the latest release, restarting a running web server.
    Update,
    /// Run the web server in the foreground until Ctrl+C (`start` runs this in the background).
    Serve {
        #[arg(long, default_value_t = daemon::DEFAULT_PORT)]
        port: u16,
    },
    /// Open the web UI in the browser, starting the server if needed.
    Ui {
        #[arg(long, default_value_t = daemon::DEFAULT_PORT)]
        port: u16,
    },
    /// List, create, rename, delete or export databases.
    #[command(subcommand)]
    Db(DbCmd),
    /// Add a SQLite file to the list, edited where it is (no copy is made).
    Open { path: PathBuf },
    /// Run one read-only statement (SELECT, WITH, PRAGMA, EXPLAIN).
    Query {
        /// Database id or name.
        db: String,
        sql: String,
        /// A value for the next `?`, as JSON (5, "5", null); anything else is text.
        #[arg(short, long = "param")]
        params: Vec<String>,
        /// Most rows to return.
        #[arg(long, default_value_t = ops::DEFAULT_MAX_ROWS)]
        max_rows: usize,
    },
    /// Run a SQL script as one transaction: all of it or none of it.
    Exec {
        db: String,
        /// The script; or use --file.
        sql: Option<String>,
        /// Read the script from a file ("-" for stdin).
        #[arg(long, conflicts_with = "sql")]
        file: Option<PathBuf>,
        #[arg(long, default_value_t = ops::DEFAULT_MAX_ROWS)]
        max_rows: usize,
    },
    /// Tables, views, indexes and triggers with columns and SQL, plus the unsaved design.
    Schema { db: String },
    /// Edit the schema designer's unsaved design (the user saves it in the web UI).
    #[command(subcommand)]
    Design(DesignCmd),
    /// The database as a SQL script (schema and rows).
    Dump {
        db: String,
        #[arg(long)]
        out: Option<PathBuf>,
    },
    /// Add rows from a CSV or JSON file to an existing table.
    Import {
        db: String,
        table: String,
        #[arg(long)]
        file: PathBuf,
        /// Default: from the file's extension.
        #[arg(long, value_enum)]
        format: Option<Format>,
    },
    /// Write a read-only query's rows (all of them) as CSV or JSON.
    Export {
        db: String,
        #[arg(long)]
        sql: String,
        #[arg(long, value_enum, default_value = "csv")]
        format: Format,
        #[arg(long)]
        out: Option<PathBuf>,
    },
    /// New database with the structure of a SQLite file or another database's schema script.
    SchemaImport {
        /// Name of the new database.
        name: String,
        #[arg(long)]
        file: PathBuf,
        /// postgresql, mysql, mssql, duckdb, sqlite or generic.
        #[arg(long, default_value = "generic")]
        dialect: String,
    },
    /// A database's schema as CREATE statements for sqlite, postgresql, mysql, mssql or duckdb.
    SchemaExport {
        db: String,
        #[arg(long)]
        target: String,
        #[arg(long)]
        out: Option<PathBuf>,
    },
    /// Show a database, table, query or the schema page in the open web UI.
    Show {
        db: String,
        /// Default: table with --table, query with --sql, else editor.
        #[arg(long, value_enum)]
        view: Option<ShowView>,
        #[arg(long)]
        table: Option<String>,
        /// SQL for a new query tab (not run).
        #[arg(long)]
        sql: Option<String>,
        /// A filter as JSON: {"column":"city","op":"eq","value":"Delhi"}.
        #[arg(long = "filter")]
        filters: Vec<String>,
        /// Whether all filters must match, or any one.
        #[arg(long = "match", default_value = "all")]
        matching: String,
        /// Text to look for in every column.
        #[arg(long)]
        search: Option<String>,
        /// Sort by a column: "name" or "name:desc".
        #[arg(long)]
        sort: Vec<String>,
    },
    /// What agents did through the CLI, newest first.
    Activity {
        #[arg(long, default_value_t = 50)]
        limit: usize,
        /// Forget the whole history instead.
        #[arg(long)]
        clear: bool,
    },
    /// Print the manual for AI agents.
    Guide,
    /// Install the manual as a skill for AI agents (default: Claude Code's skills folder).
    InstallSkill {
        /// The skills folder to install into (a `sequill-cli` folder is made in it).
        #[arg(long)]
        dir: Option<PathBuf>,
        /// The agent whose skills folder to use; `all` is every agent whose home folder exists.
        #[arg(long, conflicts_with = "dir", value_parser = clap::builder::PossibleValuesParser::new(AGENTS.map(|a| a.0).into_iter().chain(["all"])))]
        agent: Option<String>,
    },
}

#[derive(Subcommand)]
enum DbCmd {
    /// Every database and design.
    List,
    /// A new SQLite database, or with --dialect a design for another database.
    Create {
        name: String,
        /// postgresql, mysql, mssql or duckdb: a schema design, not a SQLite database.
        #[arg(long)]
        dialect: Option<String>,
        /// A SQL file to run in the new database.
        #[arg(long)]
        seed: Option<PathBuf>,
    },
    Rename {
        db: String,
        name: String,
    },
    /// Delete a database Sequill keeps; a file opened in place only leaves the list.
    Delete {
        db: String,
    },
    /// Write a consistent copy of the database file.
    Export {
        db: String,
        #[arg(long)]
        out: PathBuf,
    },
}

#[derive(Subcommand)]
enum DesignCmd {
    /// Replace the unsaved design if it is still at --version (from `schema`).
    Set {
        db: String,
        #[arg(long)]
        version: i64,
        /// The draft as JSON, or @file to read it from a file.
        #[arg(long)]
        draft: String,
    },
}

/// What a command printed: JSON, or text such as SQL or CSV.
enum Output {
    Json(Value),
    Text(String),
}

type Outcome = Result<Output, String>;

fn main() -> ExitCode {
    if cfg!(windows)
        && let Ok(exe) = std::env::current_exe()
    {
        update::remove_leftover(&exe);
    }
    let cli = Cli::parse();
    let Some(dir) = cli.data_dir.clone().or_else(sequill_core::default_data_dir) else {
        return fail(
            &json!({ "error": "Could not find the data folder; pass --data-dir" }),
            cli.pretty,
        );
    };
    match run(cli.command, &dir) {
        Ok(Output::Json(value)) => {
            println!("{}", render(&value, cli.pretty));
            ExitCode::SUCCESS
        }
        Ok(Output::Text(text)) => {
            print!("{text}");
            ExitCode::SUCCESS
        }
        Err(error) => fail(&json!({ "error": error }), cli.pretty),
    }
}

fn render(value: &Value, pretty: bool) -> String {
    if pretty {
        serde_json::to_string_pretty(value)
    } else {
        serde_json::to_string(value)
    }
    .expect("JSON renders")
}

fn fail(error: &Value, pretty: bool) -> ExitCode {
    eprintln!("{}", render(error, pretty));
    ExitCode::FAILURE
}

fn read_file(path: &Path) -> Result<Vec<u8>, String> {
    if path == Path::new("-") {
        let mut bytes = Vec::new();
        std::io::stdin()
            .read_to_end(&mut bytes)
            .map_err(|e| format!("Can't read stdin: {e}"))?;
        return Ok(bytes);
    }
    std::fs::read(path).map_err(|e| format!("Can't read {}: {e}", path.display()))
}

fn read_text(path: &Path) -> Result<String, String> {
    String::from_utf8(read_file(path)?).map_err(|_| format!("{} isn't UTF-8 text", path.display()))
}

/// Writes `bytes` to `out` and says so, or returns the text to print.
fn write_or_print(text: String, out: Option<&Path>) -> Outcome {
    match out {
        Some(out) => write_file(out, text.as_bytes()),
        None => Ok(Output::Text(text)),
    }
}

fn write_file(out: &Path, bytes: &[u8]) -> Outcome {
    std::fs::write(out, bytes).map_err(|e| format!("Can't write {}: {e}", out.display()))?;
    Ok(Output::Json(
        json!({ "written": out, "bytes": bytes.len() }),
    ))
}

/// A `--param`: JSON when it parses as a cell value, otherwise the text itself.
fn param(raw: &str) -> CellValue {
    serde_json::from_str(raw).unwrap_or_else(|_| CellValue::Text(raw.to_owned()))
}

fn sort(raw: &str) -> Sort {
    match raw.rsplit_once(':') {
        Some((column, dir))
            if dir.eq_ignore_ascii_case("desc") || dir.eq_ignore_ascii_case("asc") =>
        {
            Sort {
                column: column.to_owned(),
                desc: dir.eq_ignore_ascii_case("desc"),
            }
        }
        _ => Sort {
            column: raw.to_owned(),
            desc: false,
        },
    }
}

/// Runs a data command and adds it to the activity history the web UI shows.
fn recorded(
    dir: &Path,
    tool: &str,
    db: Option<&str>,
    sql: Option<&str>,
    details: Option<Value>,
    work: impl FnOnce() -> Outcome,
) -> Outcome {
    let outcome = work();
    let result = outcome.as_ref().map(|_| ()).map_err(Clone::clone);
    ops::record(dir, tool, db, sql, details, result);
    outcome
}

fn json_out(result: sequill_core::Result<Value>) -> Outcome {
    result.map(Output::Json).map_err(|e| e.to_string())
}

/// Every command, as `{name, about, usage}`, read from the command-line definition itself so
/// the list can't drift from what the CLI accepts. Groups (`db`, `design`) list their commands.
fn commands() -> Vec<Value> {
    use clap::CommandFactory;
    fn walk(command: &clap::Command, out: &mut Vec<Value>) {
        for sub in command.get_subcommands().filter(|s| s.get_name() != "help") {
            if sub.has_subcommands() {
                walk(sub, out);
                continue;
            }
            let name = sub.get_bin_name().unwrap_or(sub.get_name());
            let usage = sub.clone().render_usage().to_string();
            out.push(json!({
                "name": name.trim_start_matches("sequill-cli "),
                "about": sub.get_about().map(ToString::to_string),
                "usage": usage.trim_start_matches("Usage: "),
                "args": sub.get_arguments().filter(|a| !a.is_global_set() && a.get_id() != "help").map(arg).collect::<Vec<_>>(),
            }));
        }
    }
    /// One argument as `{name, help, default?}`: "<DB>" for a positional one, "--port <PORT>" for an option.
    fn arg(a: &clap::Arg) -> Value {
        let value = a
            .get_value_names()
            .and_then(|v| v.first())
            .map(ToString::to_string)
            .unwrap_or_else(|| a.get_id().as_str().to_uppercase());
        let name = match a.get_long() {
            Some(long) if a.get_num_args().is_some_and(|n| n.takes_values()) => {
                format!("--{long} <{value}>")
            }
            Some(long) => format!("--{long}"),
            None => format!("<{value}>"),
        };
        let mut out = json!({ "name": name, "help": a.get_help().map(ToString::to_string) });
        if let Some(default) = a.get_default_values().first() {
            out["default"] = json!(default.to_string_lossy());
        }
        out
    }
    let mut cli = Cli::command();
    // Fills in each command's full name ("sequill-cli db create").
    cli.build();
    let mut out = Vec::new();
    walk(&cli, &mut out);
    out
}

/// What `info` prints: the project, its version and every command.
fn info(dir: &Path) -> Value {
    json!({
        "name": "sequill-cli",
        "version": env!("CARGO_PKG_VERSION"),
        "description": env!("CARGO_PKG_DESCRIPTION"),
        "about": "Sequill's SQLite browser and editor as one program: a web UI for people (`start`, then `ui`) and JSON commands for AI agents. It works on the same databases as the Sequill desktop app. Every command prints one JSON value on stdout; errors are {\"error\": ...} on stderr with exit code 1. Data commands work whether or not the web server runs.",
        "repository": env!("CARGO_PKG_REPOSITORY"),
        "sqliteVersion": sequill_core::sqlite_version(),
        "dataDir": dir,
        "globalOptions": ["--data-dir <PATH>", "--pretty", "--help", "--version"],
        "manual": "sequill-cli guide",
        "commands": commands(),
    })
}

fn run(command: Cmd, dir: &Path) -> Outcome {
    match command {
        Cmd::Version => Ok(Output::Json(json!({
            "name": "sequill-cli",
            "version": env!("CARGO_PKG_VERSION"),
            "sqliteVersion": sequill_core::sqlite_version(),
            "dataDir": dir,
        }))),
        Cmd::Info => Ok(Output::Json(info(dir))),
        Cmd::Status => Ok(Output::Json(daemon::status(dir))),
        Cmd::Start { port } => daemon::start(dir, port).map(Output::Json),
        Cmd::Stop => daemon::stop(dir).map(Output::Json),
        Cmd::Restart { port } => {
            daemon::stop(dir)?;
            daemon::start(dir, port).map(Output::Json)
        }
        Cmd::Update => {
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            update::update(&exe).map(Output::Json)
        }
        Cmd::Serve { port } => {
            let runtime = tokio::runtime::Runtime::new().map_err(|e| e.to_string())?;
            runtime.block_on(server::serve(dir.to_owned(), port))?;
            Ok(Output::Json(json!({ "stopped": true })))
        }
        Cmd::Ui { port } => {
            let url = match daemon::url(dir) {
                Some(url) => url,
                None => {
                    daemon::start(dir, port)?;
                    daemon::url(dir).ok_or("The server started but doesn't answer")?
                }
            };
            daemon::open_browser(&url)?;
            Ok(Output::Json(json!({ "opened": url })))
        }
        Cmd::Db(DbCmd::List) => recorded(dir, "list_databases", None, None, None, || {
            json_out(ops::list(dir))
        }),
        Cmd::Db(DbCmd::Create {
            name,
            dialect,
            seed,
        }) => {
            let details = json!({ "name": name, "dialect": dialect });
            recorded(dir, "create_database", None, None, Some(details), || {
                let seed = seed.as_deref().map(read_text).transpose()?;
                json_out(ops::create(dir, &name, dialect.as_deref(), seed.as_deref()))
            })
        }
        Cmd::Db(DbCmd::Rename { db, name }) => recorded(
            dir,
            "rename_database",
            Some(&db),
            None,
            Some(json!({ "name": name })),
            || json_out(ops::rename(dir, &db, &name)),
        ),
        Cmd::Db(DbCmd::Delete { db }) => {
            recorded(dir, "delete_database", Some(&db), None, None, || {
                json_out(ops::delete(dir, &db))
            })
        }
        Cmd::Db(DbCmd::Export { db, out }) => recorded(
            dir,
            "export_database",
            Some(&db),
            None,
            Some(json!({ "out": out })),
            || {
                write_file(
                    &out,
                    &ops::export_file(dir, &db).map_err(|e| e.to_string())?,
                )
            },
        ),
        Cmd::Open { path } => recorded(
            dir,
            "open_database",
            None,
            None,
            Some(json!({ "path": path })),
            || json_out(ops::open(dir, &path)),
        ),
        Cmd::Query {
            db,
            sql,
            params,
            max_rows,
        } => {
            let params: Vec<CellValue> = params.iter().map(|p| param(p)).collect();
            recorded(dir, "query", Some(&db), Some(&sql), None, || {
                json_out(ops::query(dir, &db, &sql, &params, Some(max_rows)))
            })
        }
        Cmd::Exec {
            db,
            sql,
            file,
            max_rows,
        } => {
            let script = match (sql, file) {
                (Some(sql), _) => sql,
                (None, Some(file)) => read_text(&file)?,
                (None, None) => {
                    return Err("Give the SQL, or --file <path> (\"-\" for stdin)".into());
                }
            };
            recorded(dir, "execute", Some(&db), Some(&script), None, || {
                json_out(ops::exec(dir, &db, &script, Some(max_rows)))
            })
        }
        Cmd::Schema { db } => recorded(dir, "get_schema", Some(&db), None, None, || {
            json_out(ops::schema(dir, &db))
        }),
        Cmd::Design(DesignCmd::Set { db, version, draft }) => {
            let text = match draft.strip_prefix('@') {
                Some(path) => read_text(Path::new(path))?,
                None => draft,
            };
            let draft = serde_json::from_str(&text).map_err(|e| format!("Bad draft: {e}"))?;
            recorded(
                dir,
                "set_design",
                Some(&db),
                None,
                Some(json!({ "version": version })),
                || json_out(ops::design_set(dir, &db, version, &draft)),
            )
        }
        Cmd::Dump { db, out } => recorded(dir, "dump", Some(&db), None, None, || {
            write_or_print(
                ops::dump(dir, &db).map_err(|e| e.to_string())?,
                out.as_deref(),
            )
        }),
        Cmd::Import {
            db,
            table,
            file,
            format,
        } => {
            let format = format.unwrap_or_else(|| Format::of(&file));
            recorded(
                dir,
                "import_rows",
                Some(&db),
                None,
                Some(json!({ "table": table, "file": file })),
                || {
                    json_out(ops::import_rows(
                        dir,
                        &db,
                        &table,
                        &read_file(&file)?,
                        format,
                    ))
                },
            )
        }
        Cmd::Export {
            db,
            sql,
            format,
            out,
        } => recorded(dir, "export_rows", Some(&db), Some(&sql), None, || {
            write_or_print(
                ops::export_rows(dir, &db, &sql, format).map_err(|e| e.to_string())?,
                out.as_deref(),
            )
        }),
        Cmd::SchemaImport {
            name,
            file,
            dialect,
        } => recorded(
            dir,
            "import_schema",
            Some(&name),
            None,
            Some(json!({ "dialect": dialect, "file": file })),
            || json_out(ops::import_schema(dir, &name, &dialect, &read_file(&file)?)),
        ),
        Cmd::SchemaExport { db, target, out } => recorded(
            dir,
            "export_schema",
            Some(&db),
            None,
            Some(json!({ "target": target })),
            || {
                write_or_print(
                    ops::export_schema(dir, &db, &target).map_err(|e| e.to_string())?,
                    out.as_deref(),
                )
            },
        ),
        Cmd::Show {
            db,
            view,
            table,
            sql,
            filters,
            matching,
            search,
            sort: sorts,
        } => {
            let filters = filters
                .iter()
                .map(|f| {
                    serde_json::from_str::<Filter>(f).map_err(|e| format!("Bad --filter {f}: {e}"))
                })
                .collect::<Result<Vec<_>, _>>()?;
            let matching: FilterMatch =
                serde_json::from_value(json!(matching)).map_err(|_| "--match is all or any")?;
            let view = view.unwrap_or(if table.is_some() {
                ShowView::Table
            } else if sql.is_some() {
                ShowView::Query
            } else {
                ShowView::Editor
            });
            let args = ShowArgs {
                database: db,
                view,
                table,
                filters,
                matching,
                search,
                sort: sorts.iter().map(|s| sort(s)).collect(),
                sql,
            };
            let details = json!({ "view": view, "table": args.table });
            recorded(
                dir,
                "show_in_app",
                Some(&args.database),
                args.sql.as_deref(),
                Some(details),
                || {
                    let checked = ops::show_request(dir, &args).map_err(|e| e.to_string())?;
                    daemon::show(dir, &checked["request"])?;
                    Ok(Output::Json(
                        json!({ "shown": true, "database": checked["database"], "view": view }),
                    ))
                },
            )
        }
        Cmd::Activity { limit, clear } => json_out(if clear {
            ops::clear_activity(dir)
        } else {
            ops::activity(dir, limit)
        }),
        Cmd::Guide => Ok(Output::Text(SKILL.to_owned())),
        Cmd::InstallSkill {
            dir: Some(skills), ..
        } => Ok(Output::Json(json!({ "installed": write_skill(&skills)? }))),
        Cmd::InstallSkill { dir: None, agent } => {
            let home = std::env::home_dir().ok_or("Can't find the home folder; pass --dir")?;
            match agent {
                None => Ok(Output::Json(
                    json!({ "installed": write_skill(&home.join(".claude").join("skills"))? }),
                )),
                Some(agent) => {
                    let codex_home = std::env::var_os("CODEX_HOME").map(PathBuf::from);
                    Ok(Output::Json(install_skill_for(
                        &agent,
                        &home,
                        codex_home.as_deref(),
                    )?))
                }
            }
        }
    }
}

/// Writes the manual to `<skills>/sequill-cli/SKILL.md`, replacing an older copy.
fn write_skill(skills: &Path) -> Result<PathBuf, String> {
    let folder = skills.join("sequill-cli");
    std::fs::create_dir_all(&folder)
        .map_err(|e| format!("Can't create {}: {e}", folder.display()))?;
    let file = folder.join("SKILL.md");
    std::fs::write(&file, SKILL).map_err(|e| format!("Can't write {}: {e}", file.display()))?;
    Ok(file)
}

/// Installs the skill for one agent in `AGENTS`, or with `all` for each one whose home folder
/// exists, so it never makes a home folder for an agent the user doesn't have.
fn install_skill_for(agent: &str, home: &Path, codex_home: Option<&Path>) -> Result<Value, String> {
    // Checked before writing: installing for Codex makes ~/.agents, the `agents` home folder.
    let targets: Vec<_> = AGENTS
        .into_iter()
        .filter(|(name, ..)| agent == "all" || agent == *name)
        .map(|(name, own_home, skills_parent)| {
            let own_home = match codex_home {
                Some(codex_home) if name == "codex" => codex_home.to_path_buf(),
                _ => home.join(own_home),
            };
            (
                name,
                agent != "all" || own_home.is_dir(),
                own_home,
                skills_parent,
            )
        })
        .collect();
    let mut installed = Vec::new();
    let mut skipped = Vec::new();
    for (name, present, own_home, skills_parent) in targets {
        if !present {
            let reason = format!("{} not found", own_home.display());
            skipped.push(json!({ "agent": name, "reason": reason }));
            continue;
        }
        let file = write_skill(&home.join(skills_parent).join("skills"))?;
        installed.push(json!({ "agent": name, "file": file }));
    }
    Ok(json!({ "installed": installed, "skipped": skipped }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn info_lists_every_command_with_its_usage() {
        let info = info(Path::new("data"));
        assert_eq!(info["version"], env!("CARGO_PKG_VERSION"));
        let commands = info["commands"].as_array().unwrap();
        let names: Vec<&str> = commands
            .iter()
            .map(|c| c["name"].as_str().unwrap())
            .collect();
        for name in [
            "info",
            "start",
            "status",
            "db create",
            "design set",
            "query",
            "show",
            "install-skill",
        ] {
            assert!(names.contains(&name), "{name} missing from {names:?}");
        }
        assert!(!names.contains(&"db"), "groups list their commands instead");
        let create = commands.iter().find(|c| c["name"] == "db create").unwrap();
        assert!(
            create["usage"]
                .as_str()
                .unwrap()
                .starts_with("sequill-cli db create"),
            "{create}"
        );
        assert!(create["about"].is_string());
        let args: Vec<&str> = create["args"]
            .as_array()
            .unwrap()
            .iter()
            .map(|a| a["name"].as_str().unwrap())
            .collect();
        assert_eq!(args, ["<NAME>", "--dialect <DIALECT>", "--seed <SEED>"]);
        let start = commands.iter().find(|c| c["name"] == "start").unwrap();
        assert_eq!(start["args"][0]["default"], "7380");
    }

    #[test]
    fn reads_params_as_json_or_text() {
        assert_eq!(param("5"), CellValue::Integer(5));
        assert_eq!(param("\"5\""), CellValue::Text("5".into()));
        assert_eq!(param("null"), CellValue::Null);
        assert_eq!(param("Delhi"), CellValue::Text("Delhi".into()));
    }

    #[test]
    fn reads_sort_keys() {
        assert!(sort("name:desc").desc);
        assert!(!sort("name").desc);
        assert_eq!(
            sort("time:12").column,
            "time:12",
            "only asc/desc are directions"
        );
    }

    fn files(result: &Value) -> Vec<(String, PathBuf)> {
        result["installed"]
            .as_array()
            .unwrap()
            .iter()
            .map(|i| {
                (
                    i["agent"].as_str().unwrap().to_owned(),
                    i["file"].as_str().unwrap().into(),
                )
            })
            .collect()
    }

    #[test]
    fn installs_the_skill_in_each_agents_folder() {
        let home = tempfile::tempdir().unwrap();
        let home = home.path();
        for (agent, folder) in [
            ("claude", ".claude"),
            ("codex", ".agents"),
            ("gemini", ".gemini"),
            ("cursor", ".cursor"),
            ("agents", ".agents"),
        ] {
            let result = install_skill_for(agent, home, None).unwrap();
            let file = home.join(folder).join("skills/sequill-cli/SKILL.md");
            assert_eq!(files(&result), [(agent.to_owned(), file.clone())]);
            assert_eq!(std::fs::read_to_string(file).unwrap(), SKILL);
        }
    }

    #[test]
    fn install_skill_all_skips_agents_without_a_home_folder() {
        let home = tempfile::tempdir().unwrap();
        let home = home.path();
        std::fs::create_dir(home.join(".claude")).unwrap();
        std::fs::create_dir(home.join(".gemini")).unwrap();
        let skills = home.join(".gemini/skills/sequill-cli");
        std::fs::create_dir_all(&skills).unwrap();
        std::fs::write(skills.join("SKILL.md"), "old").unwrap();

        let result = install_skill_for("all", home, None).unwrap();
        let agents: Vec<String> = files(&result).into_iter().map(|(a, _)| a).collect();
        assert_eq!(agents, ["claude", "gemini"]);
        let skipped: Vec<&str> = result["skipped"]
            .as_array()
            .unwrap()
            .iter()
            .map(|s| s["agent"].as_str().unwrap())
            .collect();
        assert_eq!(skipped, ["codex", "cursor", "agents"]);
        assert!(
            result["skipped"][0]["reason"]
                .as_str()
                .unwrap()
                .ends_with(".codex not found")
        );
        assert!(!home.join(".codex").exists() && !home.join(".agents").exists());
        assert_eq!(
            std::fs::read_to_string(skills.join("SKILL.md")).unwrap(),
            SKILL,
            "re-running updates it"
        );
    }

    #[test]
    fn install_skill_all_finds_codex_in_codex_home() {
        let home = tempfile::tempdir().unwrap();
        let codex_home = tempfile::tempdir().unwrap();
        let result = install_skill_for("all", home.path(), Some(codex_home.path())).unwrap();
        let file = home.path().join(".agents/skills/sequill-cli/SKILL.md");
        assert_eq!(files(&result), [("codex".to_owned(), file)]);
    }

    #[test]
    fn install_skill_takes_agent_or_dir_not_both() {
        let parse = |args: &[&str]| {
            Cli::try_parse_from(["sequill-cli", "install-skill"].iter().chain(args))
        };
        let both = parse(&["--agent", "codex", "--dir", "x"]).err().unwrap();
        assert_eq!(both.kind(), clap::error::ErrorKind::ArgumentConflict);
        assert_eq!(both.exit_code(), 2);
        assert!(parse(&["--agent", "nobody"]).is_err());
        assert!(parse(&["--agent", "all"]).is_ok());
    }

    #[test]
    fn the_cli_definition_is_valid() {
        use clap::CommandFactory;
        Cli::command().debug_assert();
    }
}
