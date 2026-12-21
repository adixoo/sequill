"use client";

import { useSyncExternalStore } from "react";
import { type DeviceOs, detectOs } from "@/lib/platform";

const noSubscribe = () => () => {};
const readOs = () => detectOs(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

/** The visitor's system, read after hydration; null on the server and when it can't be told. */
export function useDeviceOs(): DeviceOs | null {
  return useSyncExternalStore(noSubscribe, readOs, () => null);
}
