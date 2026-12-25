import { Hint } from "@sequill/ui/components/atoms/tooltip.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { FileDown } from "@sequill/ui/components/atoms/icons.tsx";
import { DialectIcon } from "@sequill/ui/components/molecules/dialect-icon.tsx";
import { getDialects } from "@sequill/ui/lib/sqlite/client.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import { safeFileName } from "@sequill/ui/utils/data/export.ts";
import { saveFile } from "@sequill/ui/lib/save-file.ts";
import { IMPORT_DIALECTS } from "@sequill/ui/features/vis/lib/dialects.ts";
import type { Dialect } from "@sequill/ui/types/features/vis/lib/dialects.ts";

interface ExportSchemaMenuProps {
  /** The whole design as SQLite statements (the schema with unsaved changes); may throw
   * while the design has problems. Built only when exporting. */
  statements(): string[];
  /** Names the downloaded file. */
  name: string;
}

/** Downloads the design's schema as CREATE statements for another database. */
export function ExportSchemaMenu({ statements, name }: ExportSchemaMenuProps) {
  const download = (target: Dialect) =>
    saveFile(`${safeFileName(name)}-${target.value}.sql`, () =>
      getDialects()
        .exportSchema(statements(), target.value)
        .catch((error: unknown) => {
          throw new Error(`The schema couldn't be exported: ${errorMessage(error)}`);
        }),
    );
  return (
    <DropdownMenu>
      <Hint label="Export the schema for another database">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost">
            <FileDown /> <span className="max-sm:sr-only">Export</span>
          </Button>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs font-normal text-ink-muted">
          Schema as SQL for
        </DropdownMenuLabel>
        {IMPORT_DIALECTS.map((target) => (
          <DropdownMenuItem key={target.value} onSelect={() => void download(target)}>
            <DialectIcon dialect={target.value} className="size-(--icon)" />
            {target.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
