"use client";
import { useSyncExternalStore } from "react";
import { launchActive } from "./pricing";

const subscribe = () => () => {};

/**
 * Whether the launch offer is running, for the screens that show prices. The static pages are built with the build clock and the browser then
 * reads its own, so a page built before the last day corrects itself once the offer has ended (no hydration mismatch). The server decides what
 * is actually charged from its own clock (lib/billing/study.ts); this only decides what the page says.
 */
export function useLaunchOffer(): boolean {
  return useSyncExternalStore(subscribe, () => launchActive(), () => launchActive());
}
