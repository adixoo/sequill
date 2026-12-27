/** What a column does in its table (keys and indexes), read from the schema for the schema icons. */
import type { ColumnKeys, RelationInfo, SchemaMark } from "@sequill/ui/types/lib/sqlite/types.ts";

/** The keys and indexes column `name` of `rel` belongs to. */
export function columnKeys(rel: RelationInfo, name: string): ColumnKeys {
  const indexes = rel.indexes.filter((ix) => ix.origin !== "pk" && ix.columns.includes(name));
  const fk = rel.foreignKeys.find((k) => k.from === name);
  const others = (columns: string[]) => columns.filter((c) => c !== name);
  // Only a whole-table index on this column alone makes its own values unique.
  const unique = indexes.filter((ix) => ix.unique && !ix.partial && ix.columns.length === 1);
  return {
    pk: rel.columns.some((c) => c.name === name && c.pk > 0),
    pkWith: others(rel.columns.filter((c) => c.pk > 0).map((c) => c.name)),
    fk: fk
      ? { ...fk, with: others(rel.foreignKeys.filter((k) => k.id === fk.id).map((k) => k.from)) }
      : null,
    unique: unique.length > 0,
    uniqueWith: others(indexes.find((ix) => ix.unique && !ix.partial)?.columns ?? []),
    indexed: indexes.length > unique.length,
  };
}

const together = (others: string[] | undefined) =>
  others?.length ? ` together with ${others.join(", ")}` : "";

/** The marks to show for a column, most important first. A unique column is always indexed. */
export function columnMarks(keys: ColumnKeys): { mark: SchemaMark; label: string }[] {
  const marks: { mark: SchemaMark; label: string }[] = [];
  if (keys.pk) {
    marks.push({
      mark: keys.pkWith?.length ? "compositePk" : "pk",
      label: `Primary key${together(keys.pkWith)}`,
    });
  }
  if (keys.fk) {
    marks.push({ mark: "fk", label: `Foreign key to ${keys.fk.table}${together(keys.fk.with)}` });
  }
  if (keys.unique) marks.push({ mark: "unique", label: "Unique" });
  else if (keys.indexed) {
    const label = keys.uniqueWith?.length ? `Unique${together(keys.uniqueWith)}` : "Indexed";
    marks.push({ mark: "index", label });
  }
  return marks;
}
