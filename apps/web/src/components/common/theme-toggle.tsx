"use client";

import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { useTheme } from "@sequill/ui/lib/theme.ts";
import { Icon } from "@/components/ui/icon";

const NEXT = { dark: "light", light: "dark" } as const;
const ICONS = { dark: Moon02Icon, light: Sun03Icon } as const;

/**
 * One button that switches between dark and light. No menu, so it adds almost nothing to the
 * bundle. The theme is the shared UI's (class on <html>, saved under the key "theme"), so the
 * landing page and the editor agree; the stored theme is read on the client only, so the server
 * and the first client render both show the dark icon.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={`Theme: ${theme}. Switch to ${NEXT[theme]}`}
      title={`Theme: ${theme}`}
      onClick={() => setTheme(NEXT[theme])}
    >
      <Icon icon={ICONS[theme]} />
    </Button>
  );
}
