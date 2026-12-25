import { RotateCcw } from "@sequill/ui/components/atoms/icons.tsx";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Loader } from "@sequill/ui/components/molecules/pastel/loader.tsx";
import { Button } from "@sequill/ui/components/atoms/button.tsx";
import { getBackend } from "@sequill/ui/lib/backend.ts";
import { errorMessage } from "@sequill/ui/lib/sqlite/errors.ts";
import type { LoaderStage } from "@sequill/ui/types/components/molecules/pastel/loader.ts";
import type { BootStage } from "@sequill/ui/types/lib/sqlite/types.ts";
import type { BootStep } from "@sequill/ui/types/components/templates/app-boot.ts";

interface AppBootProps {
  /** Downloads the page's UI chunk; runs in parallel with booting SQLite. Must be stable. */
  load(): Promise<ComponentType>;
  /** What is starting, e.g. "the editor". */
  name: string;
  /** The engine's own stages to list before "Loading the interface"; none: one "Starting SQLite". */
  steps?: readonly BootStep[];
  /** Why the engine can't start here (a missing browser feature); null when it can. */
  unsupported?(): string | null;
  /** Runs once the engine and the interface are both ready. */
  onReady?(): void;
  /** Shown next to "Try again" when the start failed. */
  errorActions?: ReactNode;
}

function stepState(current: BootStage | null, steps: readonly BootStep[], i: number) {
  const at =
    current === null
      ? -1
      : current === "ready"
        ? steps.length
        : steps.findIndex((s) => s.stage === current);
  return at > i ? "done" : at === i || (current === null && i === 0) ? "active" : "pending";
}

/**
 * Starts the app's SQLite and downloads a page's UI in parallel,
 * showing each stage. The UI chunk never blocks the first paint.
 */
export function AppBoot({ load, name, steps, unsupported, onReady, errorActions }: AppBootProps) {
  const [stage, setStage] = useState<BootStage | null>(null);
  const [Shell, setShell] = useState<ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const start = useCallback(() => {
    const why = unsupported?.();
    if (why) {
      Promise.resolve().then(() => setError(why));
      return;
    }
    const engine = getBackend().boot((p) => setStage(p.stage));
    Promise.all([engine, load()]).then(
      ([, shell]) => {
        setShell(() => shell);
        onReady?.();
      },
      (e) => setError(errorMessage(e)),
    );
  }, [load, unsupported, onReady]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  if (Shell && stage === "ready") return <Shell />;

  const engineSteps: LoaderStage[] = steps
    ? steps.map((s, i) => ({ label: s.label, state: stepState(stage, steps, i) }))
    : [{ label: "Starting SQLite", state: stage === "ready" ? "done" : "active" }];

  return (
    <div
      data-density="comfortable"
      className="flex min-h-dvh items-center justify-center bg-canvas p-6"
    >
      {error ? (
        <div role="alert" className="flex max-w-md flex-col items-start gap-4">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {name.charAt(0).toUpperCase() + name.slice(1)} could not load
          </h1>
          <p className="text-sm leading-relaxed text-ink-soft">{error}</p>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setError(null);
                setStage(null);
                start();
              }}
            >
              <RotateCcw /> Try again
            </Button>
            {errorActions}
          </div>
        </div>
      ) : (
        <Loader
          label={`Starting ${name}`}
          stages={[
            ...engineSteps,
            {
              label: "Loading the interface",
              state: Shell ? "done" : stage === "ready" ? "active" : "pending",
            },
          ]}
        />
      )}
    </div>
  );
}
