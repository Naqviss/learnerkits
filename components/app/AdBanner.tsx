"use client";

import { useEffect, useState } from "react";
import { adsSupported } from "@/lib/ads/admob";
import { setBanner } from "@/lib/ads/banner";
import { refreshAdFree, useAdFree } from "@/lib/ads/premium";

/**
 * Keeps the bottom banner in step with the app. Hidden for subscribers, during the launch animation and
 * while a sheet or lesson is open (a native ad would cover their buttons). Renders nothing.
 */
export function AdBanner() {
  const [checked, setChecked] = useState(false); // ask Play first, so a subscriber never sees an ad flash
  const free = useAdFree();
  useEffect(() => {
    if (!adsSupported()) return;
    void refreshAdFree().finally(() => setChecked(true));
    const onVisible = () => { if (document.visibilityState === "visible") void refreshAdFree(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  useEffect(() => {
    if (!adsSupported() || !checked) return;
    const root = document.documentElement;
    const sync = () => setBanner(!free && !root.dataset.launching && !document.querySelector("dialog[open]"));
    sync();
    const watcher = new MutationObserver(sync);
    watcher.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "data-launching"] });
    return () => watcher.disconnect();
  }, [checked, free]);
  return null;
}
