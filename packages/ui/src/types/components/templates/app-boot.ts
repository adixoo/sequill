import type { BootStage } from "@sequill/ui/types/lib/sqlite/types.ts";

/** One stage of starting the engine, as the loader lists it. */
export interface BootStep {
  stage: BootStage;
  label: string;
}
