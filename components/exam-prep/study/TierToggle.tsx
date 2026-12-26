"use client";

import styles from "./study.module.css";
import { useTier } from "./tier";

/** Core or Core + Supplement, for the Cambridge IGCSE qualification that is taught in two tiers. */
export function TierToggle() {
  const [tier, setTier] = useTier();
  return <div className={styles.tierBar} role="group" aria-label="Which content to show">
    <span>Show</span>
    <button type="button" aria-pressed={tier === "core"} onClick={() => setTier("core")}>Core only</button>
    <button type="button" aria-pressed={tier === "supplement"} onClick={() => setTier("supplement")}>Core + Supplement</button>
  </div>;
}
