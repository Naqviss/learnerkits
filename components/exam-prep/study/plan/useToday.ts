"use client";
import { useEffect, useState } from "react";

/** The current date and time, refreshed every minute and when the tab comes back into view, so "today" and the countdowns stay right on a screen left open overnight. */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  return now;
}
