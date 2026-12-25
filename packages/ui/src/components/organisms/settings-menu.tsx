import { Hint } from "@sequill/ui/components/atoms/tooltip.tsx";
import { Moon, Rows2, Rows3, Settings, Sun } from "@sequill/ui/components/atoms/icons.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { Label } from "@sequill/ui/components/atoms/label.tsx";
import { Switch } from "@sequill/ui/components/atoms/switch.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@sequill/ui/components/atoms/popover.tsx";
import { PillGroup, PillGroupItem } from "@sequill/ui/components/atoms/pill-group.tsx";
import {
  useChooseExportFolder,
  useExportSettings,
  useSetExportAsk,
} from "@sequill/ui/hooks/use-export-settings.ts";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { useTheme } from "@sequill/ui/lib/theme.ts";
import { useWorkspace } from "@sequill/ui/store/workspace.ts";
import type { ThemeName } from "@sequill/ui/types/lib/theme.ts";
import type { Density } from "@sequill/ui/types/store/workspace.ts";

/** Where exports and downloads go: the folder, and whether every save asks instead. */
function ExportSettingsGroup() {
  const settings = useExportSettings();
  const chooseFolder = useChooseExportFolder();
  const setAsk = useSetExportAsk();
  const folder = settings.data?.folder;
  return (
    <>
      <p className="q-label text-ink-muted">Export folder</p>
      <div className="flex items-center gap-2">
        {/* Cut from the start, so the folder's own name stays in view. */}
        <p dir="rtl" title={folder} className="min-w-0 flex-1 truncate text-left text-sm text-ink">
          <bdi dir="ltr">{folder ?? "…"}</bdi>
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!settings.data || chooseFolder.isPending}
          onClick={() => chooseFolder.mutate()}
        >
          Change
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="export-ask" className="text-sm text-ink">
          Always ask where to save
        </Label>
        <Switch
          id="export-ask"
          checked={settings.data?.ask ?? false}
          disabled={!settings.data || setAsk.isPending}
          onCheckedChange={(ask) => setAsk.mutate(ask)}
        />
      </div>
    </>
  );
}

/** The app's settings in a popover: theme, row density and where exports go. */
export function SettingsMenu() {
  const { theme, setTheme } = useTheme();
  const density = useWorkspace((s) => s.density);
  const setDensity = useWorkspace((s) => s.setDensity);
  return (
    <Popover>
      <Hint label="Settings">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Settings">
            <Settings />
          </Button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-3">
        <p className="q-label text-ink-muted">Theme</p>
        <PillGroup
          value={theme}
          onValueChange={(v) => setTheme(v as ThemeName)}
          aria-label="Theme"
          className="w-full"
        >
          <PillGroupItem value="dark">
            <Moon /> Dark
          </PillGroupItem>
          <PillGroupItem value="light">
            <Sun /> Light
          </PillGroupItem>
        </PillGroup>
        <p className="q-label text-ink-muted">Rows</p>
        <PillGroup
          value={density}
          onValueChange={(v) => setDensity(v as Density)}
          aria-label="Row density"
          className="w-full"
        >
          <PillGroupItem value="comfortable">
            <Rows2 /> Comfortable
          </PillGroupItem>
          <PillGroupItem value="compact">
            <Rows3 /> Compact
          </PillGroupItem>
        </PillGroup>
        {getBackend().exportFolder && <ExportSettingsGroup />}
      </PopoverContent>
    </Popover>
  );
}
