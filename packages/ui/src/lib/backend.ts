/** The app's backend, set once by its entry point (`mountApp`) and read by the shared UI. */
import type { Backend } from "@sequill/ui/types/lib/backend.ts";

let current: Backend | null = null;
const waiting: ((backend: Backend) => void)[] = [];

export function setBackend(backend: Backend): void {
  current = backend;
  for (const start of waiting.splice(0)) start(backend);
}

export function getBackend(): Backend {
  if (!current) throw new Error("No backend is set: call setBackend first");
  return current;
}

/** Runs `start` once there is a backend: now, or when it is set. Never runs without one (tests). */
export function onBackend(start: (backend: Backend) => void): void {
  if (current) start(current);
  else waiting.push(start);
}
