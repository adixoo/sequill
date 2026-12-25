import { Download } from "@sequill/ui/components/atoms/icons.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { EXPORT_FORMATS, safeFileName, serialize } from "@sequill/ui/utils/data/export.ts";
import { saveFile } from "@sequill/ui/lib/save-file.ts";
import type { ExportFormat } from "@sequill/ui/types/utils/data/export.ts";
import type { ExportSource } from "@sequill/ui/types/features/editor/components/export-menu.ts";

interface ExportMenuProps {
  /** Used for the file name and as the table name in SQL INSERTs. */
  name: string;
  sources: ExportSource[];
  disabled?: boolean;
}

function exportRows(source: ExportSource, format: ExportFormat, name: string): Promise<void> {
  const meta = EXPORT_FORMATS[format];
  return saveFile(
    `${safeFileName(name)}.${meta.extension}`,
    async () => {
      const { columns, rows } = await source.load();
      return serialize(format, name, columns, rows);
    },
    `Preparing ${meta.label}…`,
  );
}

export function ExportMenu({ name, sources, disabled }: ExportMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" disabled={disabled} aria-label="Export">
          <Download />
          <span>Export</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {sources.map((source, i) => (
          <div key={source.label}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="q-label text-ink-muted">{source.label}</DropdownMenuLabel>
            {(Object.keys(EXPORT_FORMATS) as ExportFormat[]).map((format) => (
              <DropdownMenuItem key={format} onSelect={() => void exportRows(source, format, name)}>
                {EXPORT_FORMATS[format].label}
                <span className="ml-auto font-mono text-[0.6875rem] text-ink-muted">
                  .{EXPORT_FORMATS[format].extension}
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
