"use client";

import { HierarchySquare02Icon, TableIcon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/common/logo";
import { SettingsMenu } from "@/components/common/settings-menu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { APP_NAME } from "@/lib/constants";

export type AppPage = "editor" | "schema";

const PAGES = [
  { value: "editor", label: "Editor", icon: TableIcon, href: "/app" },
  { value: "schema", label: "Schema", icon: HierarchySquare02Icon, href: "/vis" },
] as const;

interface AppHeaderProps {
  /** The page shown, picked in the "SequillDB / page" switcher. */
  page: AppPage;
  /** Goes to another page; by default straight there. The schema page asks first if a design is unsaved. */
  onPageChange?(page: AppPage): void;
  /** Shown before the logo, such as the button that opens the sidebar on phones. */
  leading?: ReactNode;
  /** Fills the middle of the bar, such as the database switcher. */
  children?: ReactNode;
  /** Shown at the right end of the bar, before the settings. */
  actions?: ReactNode;
}

/** The one bar across the top of every app page: "SequillDB / page" switcher, the page's own controls, actions and settings. */
export function AppHeader({ page, onPageChange, leading, children, actions }: AppHeaderProps) {
  const router = useRouter();
  const current = PAGES.find((p) => p.value === page)!;
  const change =
    onPageChange ?? ((p: AppPage) => router.push(PAGES.find((x) => x.value === p)!.href));
  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-hairline bg-surface px-2">
      {leading}
      <Link
        href="/"
        aria-label={`${APP_NAME} home`}
        className="mx-1 flex shrink-0 items-center rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:hidden"
      >
        <Logo size={24} className="rounded-md" />
      </Link>
      <span aria-hidden className="text-ink-muted max-md:hidden">
        /
      </span>
      <h1 className="sr-only">{current.label}</h1>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="shrink-0 gap-1.5 px-2"
            aria-label={`Page: ${current.label}`}
          >
            <Icon icon={current.icon} />
            <span className="font-semibold tracking-[-0.015em] text-ink max-sm:sr-only">
              {current.label}
            </span>
            <Icon icon={UnfoldMoreIcon} className="text-ink-muted" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuRadioGroup
            value={page}
            onValueChange={(v) => v !== page && change(v as AppPage)}
          >
            {PAGES.map((p) => (
              <DropdownMenuRadioItem key={p.value} value={p.value}>
                <Icon icon={p.icon} /> {p.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
      <div className="flex shrink-0 items-center gap-1">
        {actions}
        <SettingsMenu />
      </div>
    </header>
  );
}
