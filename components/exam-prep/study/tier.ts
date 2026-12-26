"use client";
import { useSyncExternalStore } from "react";

// Cambridge IGCSE has Core and Supplement content. The choice is remembered in this browser and shared by every view.
export type Tier = "core" | "supplement";
const key = "learnerkits-study-tier-v1";
const listeners = new Set<() => void>();

function read(): Tier {
  try { return localStorage.getItem(key) === "core" ? "core" : "supplement"; } catch { return "supplement"; }
}
export function useTier(): [Tier, (tier: Tier) => void] {
  const tier = useSyncExternalStore(
    (listener) => { listeners.add(listener); window.addEventListener("storage", listener); return () => { listeners.delete(listener); window.removeEventListener("storage", listener); }; },
    read,
    () => "supplement" as Tier,
  );
  return [tier, (next) => { try { localStorage.setItem(key, next); } catch { /* kept for this visit only */ } for (const listener of listeners) listener(); }];
}
