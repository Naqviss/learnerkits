"use client";

import { useEffect } from "react";
import { scheduleReminders } from "@/lib/streak/reminders";
import { useStreaks } from "@/lib/streak/store";

/** Re-books notifications when the app opens and whenever streaks or the reminder change. Renders nothing. */
export function StreakReminders() {
  const state = useStreaks();
  useEffect(() => { if (state) void scheduleReminders(state).catch(() => undefined); }, [state]);
  return null;
}
