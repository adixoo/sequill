/** Whether the code runs in a browser served by sequill-cli (not in Node tests). */
export function isDesktop(): boolean {
  return typeof window !== "undefined";
}
