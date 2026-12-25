/**
 * What differs between the apps that share this UI and is not a Backend capability: the
 * app's name, where its pages live, and how its text says where databases are kept. An app
 * calls `configureApp` once, before it renders; the defaults are the desktop app's.
 */
import type { AppConfig } from "@sequill/ui/types/lib/app-config.ts";
import { APP_NAME } from "@sequill/ui/constants/index.ts";

export const appConfig: AppConfig = {
  name: APP_NAME,
  routes: { editor: "/", vis: "/vis" },
  homeHref: null,
  storedAt: "on this computer",
  Extras: null,
  guideOnFirstRun: true,
};

export function configureApp(
  patch: Partial<Omit<AppConfig, "routes">> & {
    routes?: Partial<AppConfig["routes"]>;
  },
): void {
  const { routes, ...rest } = patch;
  Object.assign(appConfig, rest);
  // In place: `ROUTES` in router.ts is this object, read by components at render time.
  Object.assign(appConfig.routes, routes);
}

/** "on this computer" as the start of a sentence or a label: "On this computer". */
export function storedAtCapitalized(): string {
  return appConfig.storedAt.charAt(0).toUpperCase() + appConfig.storedAt.slice(1);
}

/** "from this computer": where a deleted database is removed from. */
export function storedFrom(): string {
  return appConfig.storedAt.replace(/^(on|in) /, "from ");
}
