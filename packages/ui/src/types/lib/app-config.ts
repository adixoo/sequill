import type { ComponentType } from "react";

export interface AppConfig {
  /** The app's name in titles and the logo's description. */
  name: string;
  /** Where the editor and the schema designer live. */
  routes: { editor: string; vis: string };
  /** Where the logo links to; null: it doesn't link anywhere. */
  homeHref: string | null;
  /** Where databases are kept, as it reads in a sentence: "on this computer", "in this browser". */
  storedAt: string;
  /** Rendered inside the data providers of every page (the web app's window handoff). */
  Extras: ComponentType | null;
  /** Opens the welcome guide on the first start. */
  guideOnFirstRun: boolean;
}
