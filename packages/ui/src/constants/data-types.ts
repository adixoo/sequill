import type { DataType } from "@sequill/ui/types/constants/data-types.ts";
import type { TypeKind } from "@sequill/ui/types/utils/data/format.ts";

const type = (
  name: string,
  kind: TypeKind,
  description: string,
  ...aliases: string[]
): DataType => ({ name, kind, description, aliases });

/** Common data types of each database, keyed by dialect (see `IMPORT_DIALECTS`). */
export const DATA_TYPES: Record<string, readonly DataType[]> = {
  sqlite: [
    type("INTEGER", "number", "Whole number, up to 8 bytes", "INT"),
    type("REAL", "number", "8-byte floating-point number"),
    type("NUMERIC", "number", "Number, kept exact when it can be"),
    type("TEXT", "text", "Text of any length"),
    type("BLOB", "binary", "Bytes, stored as given"),
    type("ANY", "other", "Any value, unconverted (STRICT tables)"),
  ],
  postgresql: [
    type("smallint", "number", "2-byte integer", "int2"),
    type("integer", "number", "4-byte integer", "int", "int4"),
    type("bigint", "number", "8-byte integer", "int8"),
    type("serial", "number", "Auto-incrementing 4-byte integer", "serial4"),
    type("bigserial", "number", "Auto-incrementing 8-byte integer", "serial8"),
    type("numeric(10,2)", "number", "Exact number of chosen precision", "numeric", "decimal"),
    type("real", "number", "4-byte floating point", "float4"),
    type("double precision", "number", "8-byte floating point", "float8", "float"),
    type("boolean", "boolean", "True or false", "bool"),
    type("text", "text", "Text of any length"),
    type("varchar(255)", "text", "Text up to a length", "varchar", "character varying"),
    type("char(1)", "text", "Fixed-length text", "char", "character", "bpchar"),
    type("uuid", "uuid", "Universally unique identifier"),
    type("date", "date", "Calendar date"),
    type("time", "time", "Time of day", "time without time zone"),
    type("timestamp", "date", "Date and time", "timestamp without time zone"),
    type("timestamptz", "date", "Date and time with time zone", "timestamp with time zone"),
    type("interval", "time", "Span of time"),
    type("json", "json", "JSON, stored as text"),
    type("jsonb", "json", "JSON, stored parsed and indexable"),
    type("bytea", "binary", "Bytes"),
    type("inet", "network", "IP address"),
    type("integer[]", "array", "Array of integers", "int[]", "int4[]", "_int4"),
    type("text[]", "array", "Array of text", "_text"),
  ],
  mysql: [
    type("INT", "number", "4-byte integer", "INTEGER"),
    type("BIGINT", "number", "8-byte integer"),
    type("SMALLINT", "number", "2-byte integer"),
    type("TINYINT(1)", "boolean", "True or false", "BOOLEAN", "BOOL"),
    type("DECIMAL(10,2)", "number", "Exact number of chosen precision", "DECIMAL", "NUMERIC"),
    type("FLOAT", "number", "4-byte floating point"),
    type("DOUBLE", "number", "8-byte floating point"),
    type("VARCHAR(255)", "text", "Text up to a length", "VARCHAR"),
    type("CHAR(1)", "text", "Fixed-length text", "CHAR"),
    type("TEXT", "text", "Text up to 64 KB"),
    type("LONGTEXT", "text", "Text up to 4 GB"),
    type("DATE", "date", "Calendar date"),
    type("DATETIME", "date", "Date and time"),
    type("TIMESTAMP", "date", "Date and time, stored in UTC"),
    type("TIME", "time", "Time of day or span"),
    type("JSON", "json", "JSON document"),
    type("BLOB", "binary", "Bytes, up to 64 KB"),
    type("ENUM('a','b')", "text", "One value from a list", "ENUM"),
    type("SET('a','b')", "text", "Any values from a list", "SET"),
  ],
  mssql: [
    type("INT", "number", "4-byte integer", "INTEGER"),
    type("BIGINT", "number", "8-byte integer"),
    type("SMALLINT", "number", "2-byte integer"),
    type("TINYINT", "number", "1-byte integer, 0 to 255"),
    type("BIT", "boolean", "1, 0 or NULL"),
    type("DECIMAL(10,2)", "number", "Exact number of chosen precision", "DECIMAL", "NUMERIC"),
    type("MONEY", "number", "Currency amount"),
    type("FLOAT", "number", "8-byte floating point"),
    type("NVARCHAR(255)", "text", "Unicode text up to a length", "NVARCHAR"),
    type("NVARCHAR(MAX)", "text", "Unicode text up to 2 GB"),
    type("VARCHAR(255)", "text", "Text up to a length", "VARCHAR"),
    type("CHAR(1)", "text", "Fixed-length text", "CHAR"),
    type("DATE", "date", "Calendar date"),
    type("DATETIME2", "date", "Date and time", "DATETIME"),
    type("DATETIMEOFFSET", "date", "Date and time with offset"),
    type("TIME", "time", "Time of day"),
    type("UNIQUEIDENTIFIER", "uuid", "GUID"),
    type("VARBINARY(MAX)", "binary", "Bytes up to 2 GB", "VARBINARY"),
    type("XML", "text", "XML document"),
  ],
  duckdb: [
    type("INTEGER", "number", "4-byte integer", "INT", "INT4"),
    type("BIGINT", "number", "8-byte integer", "INT8"),
    type("HUGEINT", "number", "16-byte integer", "INT128"),
    type("SMALLINT", "number", "2-byte integer", "INT2"),
    type("DOUBLE", "number", "8-byte floating point", "FLOAT8"),
    type("DECIMAL(10,2)", "number", "Exact number of chosen precision", "DECIMAL", "NUMERIC"),
    type("BOOLEAN", "boolean", "True or false", "BOOL"),
    type("VARCHAR", "text", "Text of any length", "TEXT", "STRING"),
    type("DATE", "date", "Calendar date"),
    type("TIME", "time", "Time of day"),
    type("TIMESTAMP", "date", "Date and time", "DATETIME"),
    type("TIMESTAMPTZ", "date", "Date and time with time zone", "TIMESTAMP WITH TIME ZONE"),
    type("INTERVAL", "time", "Span of time"),
    type("UUID", "uuid", "Universally unique identifier"),
    type("JSON", "json", "JSON document"),
    type("BLOB", "binary", "Bytes", "BYTEA"),
    type("VARCHAR[]", "array", "List of text"),
    type("STRUCT(a INTEGER)", "other", "Named fields", "STRUCT"),
    type("MAP(VARCHAR, INTEGER)", "other", "Key-value pairs", "MAP"),
  ],
};

const normalize = (type: string) => type.trim().replace(/\s+/g, " ").toLowerCase();
/** The type without its length or precision: "varchar(100)" → "varchar". */
const base = (type: string) => normalize(type).replace(/\s*\(.*\)$/, "");

/**
 * The catalog entry a declared type is. `exact` when it is that type by name or alias, not
 * only the same type with another length or precision ("varchar(100)" for "varchar(255)").
 */
export function matchDataType(
  types: readonly DataType[],
  declared: string,
): { type: DataType; exact: boolean } | undefined {
  const t = normalize(declared);
  if (!t) return undefined;
  const spellings = (d: DataType) => [d.name, ...d.aliases];
  const exact = types.find((d) => spellings(d).some((s) => normalize(s) === t));
  if (exact) return { type: exact, exact: true };
  const b = base(declared);
  const loose = types.find((d) => spellings(d).some((s) => base(s) === b));
  return loose && { type: loose, exact: false };
}
