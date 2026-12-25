"use client";

import {
  Moon02Icon,
  Rows2Icon,
  Rows3Icon,
  Settings02Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useWorkspace, type Density } from "@/lib/store/workspace";

const ITEM =
  "flex-1 data-[state=on]:bg-sky-wash data-[state=on]:font-medium data-[state=on]:text-ink";

const subscribeNoop = () => () => {};

/** The app's settings in a popover: theme and row density. */
export function SettingsMenu() {
  const { theme, setTheme } = useTheme();
  const density = useWorkspace((s) => s.density);
  const setDensity = useWorkspace((s) => s.setDensity);
  // The stored theme is only known in the browser; show the default on the server.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const current = mounted && theme === "light" ? "light" : "dark";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Settings" title="Settings">
          <Icon icon={Settings02Icon} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3 p-3">
        <p className="pn-eyebrow text-ink-muted">Theme</p>
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={current}
          onValueChange={(v) => v && setTheme(v)}
          aria-label="Theme"
          className="w-full"
        >
          <ToggleGroupItem value="dark" className={ITEM}>
            <Icon icon={Moon02Icon} /> Dark
          </ToggleGroupItem>
          <ToggleGroupItem value="light" className={ITEM}>
            <Icon icon={Sun03Icon} /> Light
          </ToggleGroupItem>
        </ToggleGroup>
        <p className="pn-eyebrow text-ink-muted">Rows</p>
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={density}
          onValueChange={(v) => v && setDensity(v as Density)}
          aria-label="Row density"
          className="w-full"
        >
          <ToggleGroupItem value="comfortable" className={ITEM}>
            <Icon icon={Rows2Icon} /> Comfortable
          </ToggleGroupItem>
          <ToggleGroupItem value="compact" className={ITEM}>
            <Icon icon={Rows3Icon} /> Compact
          </ToggleGroupItem>
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  );
}
