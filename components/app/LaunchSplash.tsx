"use client";

import { useEffect } from "react";
import { appName } from "@/lib/app/info";

export function LaunchSplash() {
  useEffect(() => {
    const root = document.documentElement;
    if (!root.hasAttribute("data-launching")) return;
    const finish = () => {
      root.removeAttribute("data-launching");
      try { sessionStorage.setItem("learnerkits-launched", "1"); } catch { /* Storage is optional. */ }
    };
    // Count from first paint preparation, including time spent hydrating.
    const elapsed = performance.now() - Number(root.dataset.launching);
    const timer = window.setTimeout(finish, Math.max(0, 2000 - elapsed));
    return () => window.clearTimeout(timer);
  }, []);

  return <div className="launchSplash" role="status" aria-label={`Opening ${appName}`}>
    <div className="launchBrand">
      <img src="/learnerkits-mark.svg" width="92" height="92" alt="" />
      <strong>{appName}</strong>
    </div>
  </div>;
}
