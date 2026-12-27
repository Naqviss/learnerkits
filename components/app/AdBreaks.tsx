"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { prepareInterstitial, showAdAtBreak } from "@/lib/ads/interstitial";

/** Shows a due ad when the person moves to another screen, never on launch. Renders nothing. */
export function AdBreaks() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    void prepareInterstitial();
    const timer = window.setInterval(() => void prepareInterstitial(), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    void showAdAtBreak();
  }, [pathname]);
  return null;
}
