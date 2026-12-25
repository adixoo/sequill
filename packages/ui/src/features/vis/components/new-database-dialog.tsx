import { appConfig } from "@sequill/ui/lib/app-config.ts";
import { useState } from "react";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@sequill/ui/components/atoms/dialog.tsx";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@sequill/ui/components/atoms/responsive-dialog.tsx";
import { NameDialog } from "@sequill/ui/components/organisms/dialogs/simple-dialogs.tsx";
import { useDbActions } from "@sequill/ui/hooks/use-db-actions.ts";
import { dialectOf } from "@sequill/ui/features/vis/lib/dialects.ts";
import { hasDialects } from "@sequill/ui/lib/sqlite/client.ts";
import type { Dialect } from "@sequill/ui/types/features/vis/lib/dialects.ts";
import { DialectTiles } from "./import-schema-dialog";

/**
 * A new database for the schema designer: first which database it is for, then its name.
 * SQLite makes a database the editor opens too; any other makes a design only the designer has.
 * An app with only SQLite skips the question.
 */
export function NewDatabaseDialog({ onClose }: { onClose(): void }) {
  const [dialect, setDialect] = useState<Dialect | null>(() =>
    hasDialects() ? null : (dialectOf("sqlite") ?? null),
  );
  const actions = useDbActions();

  if (dialect) {
    const sqlite = dialect.value === "sqlite";
    return (
      <NameDialog
        title={`New ${dialect.label} database`}
        description={
          sqlite
            ? `An empty database, stored ${appConfig.storedAt}. The editor opens it too.`
            : `An empty design for ${dialect.label}, kept in the schema designer. Export its SQL to make the database.`
        }
        label="Name"
        initial=""
        submitLabel="Create"
        onSubmit={async (name) => {
          if (sqlite) await actions.createEmpty(name);
          else await actions.createDesign(name, dialect.value);
          return true;
        }}
        onClose={onClose}
      />
    );
  }

  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
      <ResponsiveDialogContent className="max-h-[92dvh] overflow-y-auto md:max-w-3xl md:p-6">
        <DialogHeader>
          <DialogTitle>New database</DialogTitle>
          <DialogDescription>Which database is it for?</DialogDescription>
        </DialogHeader>
        <DialectTiles onPick={setDialect} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
