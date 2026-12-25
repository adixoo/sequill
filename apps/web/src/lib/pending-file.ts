/**
 * A database file chosen on another page (the landing page's file reader) for
 * the editor to open. Kept in memory: a client-side navigation to /app keeps
 * it, a full page load starts empty.
 */
let pending: File | null = null;

export function handOffFile(file: File): void {
  pending = file;
}

/** The handed-off file, once: taking it clears it, so it never opens twice. */
export function takeHandedOffFile(): File | null {
  const file = pending;
  pending = null;
  return file;
}
