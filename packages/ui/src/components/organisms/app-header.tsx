import type { ReactNode } from "react";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@sequill/ui/components/atoms/dropdown-menu.tsx";
import { ChevronsUpDown, Network, Table } from "@sequill/ui/components/atoms/icons.tsx";
import { SettingsMenu } from "@sequill/ui/components/organisms/settings-menu.tsx";
import { appConfig } from "@sequill/ui/lib/app-config.ts";
import { navigate, ROUTES } from "@sequill/ui/lib/router.ts";
import { cn } from "@sequill/ui/utils/index.ts";
import type { AppPage } from "@sequill/ui/types/components/organisms/app-header.ts";

/** The routes are read when a page is picked, since the app sets them at start. */
const PAGES = [
  { value: "editor", label: "Editor", icon: Table, href: () => ROUTES.editor },
  { value: "schema", label: "Schema", icon: Network, href: () => ROUTES.vis },
] as const;

interface AppHeaderProps {
  /** The page shown, picked in the "Sequill / page" switcher. */
  page: AppPage;
  /** Goes to another page; by default straight there. The schema page asks first if a design is unsaved. */
  onPageChange?(page: AppPage): void;
  /** Shown before the title, such as the button that opens the sidebar on phones. */
  leading?: ReactNode;
  /** Fills the middle of the bar at full height, such as the database switcher (centre it). */
  children?: ReactNode;
  /** Shown at the right end of the bar, before the settings. */
  actions?: ReactNode;
  className?: string;
}

/** The app's mark; it links home where the app has a page of that name (the web app's landing page). */
function Logo() {
  const { name, homeHref } = appConfig;
  const mark = <img src="/logo.svg" alt={homeHref ? "" : name} className="size-6" />;
  if (!homeHref) return <span className="mx-1 flex max-md:sr-only">{mark}</span>;
  return (
    <a
      href={homeHref}
      aria-label={`${name} home`}
      className="mx-1 flex shrink-0 items-center rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:hidden"
    >
      {mark}
    </a>
  );
}

/** The one bar across the top of every app page: "Sequill / page" switcher, the page's own controls, actions and settings. */
export function AppHeader({
  page,
  onPageChange = (p) => navigate(PAGES.find((x) => x.value === p)!.href()),
  leading,
  children,
  actions,
  className,
}: AppHeaderProps) {
  const current = PAGES.find((p) => p.value === page)!;
  return (
    <header
      className={cn(
        "flex h-12 shrink-0 items-stretch gap-2 border-b-2 border-hairline bg-surface px-2",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-1">
        {leading}
        <Logo />
        <span aria-hidden className="text-ink-muted max-md:hidden">
          /
        </span>
        <h1 className="sr-only">{current.label}</h1>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-1.5" aria-label={`Page: ${current.label}`}>
              <current.icon />
              <span className="font-semibold tracking-[-0.015em] text-ink">{current.label}</span>
              <ChevronsUpDown className="text-ink-muted" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuRadioGroup
              value={page}
              onValueChange={(v) => v !== page && onPageChange(v as AppPage)}
            >
              {PAGES.map((p) => (
                <DropdownMenuRadioItem key={p.value} value={p.value}>
                  <p.icon /> {p.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex min-w-0 flex-1 items-stretch">{children}</div>
      <div className="flex shrink-0 items-center gap-1">
        {actions}
        <SettingsMenu />
      </div>
    </header>
  );
}
