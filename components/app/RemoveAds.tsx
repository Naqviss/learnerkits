"use client";

import { useEffect, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { adFreePlans, manageSubscription, refreshAdFree, subscribe, useAdFree, type Plan } from "@/lib/ads/premium";
import styles from "./about.module.css";

/** The ad-free subscription: plans with Play's prices, restore and manage. */
export function RemoveAdsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const free = useAdFree();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setNote("");
    void refreshAdFree();
    adFreePlans().then(setPlans, () => setPlans([]));
  }, [open]);
  async function run(action: () => Promise<string>) {
    setBusy(true); setNote("");
    try { setNote(await action()); } catch { setNote("Google Play is not available. Check your connection and try again."); }
    setBusy(false);
  }
  return (
    <AppSheet open={open} title="Remove ads" onClose={onClose}>
      <div className={styles.about}>
        {free ? <p><strong>You are ad-free.</strong> Thank you for supporting the app. Broken streaks can be restored without watching a video.</p> : <>
          <p>No banner, no full-screen ads, and broken streaks are restored without watching a video. Ask a parent or guardian before subscribing.</p>
          {plans === null ? <p>Loading prices…</p> : plans.length === 0 ? <p>The subscription is not available right now. Please try again later.</p>
            : plans.map((plan) => <button key={plan.id} type="button" className={styles.plan} disabled={busy} onClick={() => run(() => subscribe(plan))}>
              <strong>{plan.price}</strong><span>{plan.period ? `every ${plan.period}` : "subscription"}</span>
            </button>)}
          <p>The subscription renews automatically until you cancel it in Google Play. Cancel any time; ads stay off until the paid period ends.</p>
        </>}
        <div className={styles.links}>
          {!free && <button type="button" disabled={busy} onClick={() => run(async () => (await refreshAdFree()) ? "Restored. Ads are off." : "No active subscription found for this Google account.")}>Restore purchase</button>}
          <button type="button" disabled={busy} onClick={() => run(async () => { await manageSubscription(); return ""; })}>Manage subscription in Google Play</button>
        </div>
        <p role="status">{note}</p>
      </div>
    </AppSheet>
  );
}
