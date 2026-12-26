"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/session";
import { premiumEnabled } from "@/lib/billing/premium";
import { activeRows, type StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import { clearBaseline, newPurchases, readBaseline } from "@/lib/study/checkout";
import { useStudyEntitlements } from "@/lib/study/entitlements";
import { describePurchase } from "@/lib/study/purchaseText";
import s from "./buy.module.css";

type Phase = "idle" | "confirming" | "done" | "delayed" | "signedOut";

/**
 * The welcome back from Paddle's checkout (?purchase=success). The payment is recorded when Paddle's webhook reaches our server, which
 * usually takes a few seconds, so this reads the student's purchases again every two seconds for up to half a minute and says plainly
 * what it finds: what was unlocked, or that confirmation is taking longer than usual (the payment itself is safe with Paddle).
 */
export function PurchaseReturn() {
  const auth = useAuth();
  const { refresh } = useStudyEntitlements();
  const [phase, setPhase] = useState<Phase>("idle");
  const [bought, setBought] = useState<StudyEntitlementRow[]>([]);
  const userId = auth.status === "signedIn" ? auth.session?.user.id : undefined;

  // Notice the return once, and take ?purchase=success out of the address so a reload does not show it again.
  useEffect(() => {
    if (!premiumEnabled) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("purchase") !== "success") return;
    url.searchParams.delete("purchase");
    window.history.replaceState(window.history.state, "", url.toString());
    setPhase("confirming");
  }, []);

  // Nothing can be read for a signed-out visitor, so say so instead of waiting for ever.
  useEffect(() => {
    if (phase === "confirming" && auth.status === "signedOut") setPhase("signedOut");
  }, [phase, auth.status]);

  useEffect(() => {
    if (phase !== "confirming" || !userId) return;
    let cancelled = false;
    const baseline = readBaseline();
    void (async () => {
      for (let attempt = 0; attempt < 15 && !cancelled; attempt++) {
        const fresh = newPurchases(activeRows(await refresh()), baseline);
        if (cancelled) return;
        if (fresh.length) { clearBaseline(); setBought(fresh); setPhase("done"); return; }
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
      if (!cancelled) setPhase("delayed");
    })();
    return () => { cancelled = true; };
  }, [phase, userId, refresh]);

  if (phase === "idle") return null;
  return <div className={s.returned} role="status" aria-live="polite" data-phase={phase}>
    {phase === "confirming" && <><strong>Confirming your payment…</strong><p>This usually takes a few seconds. You can keep this page open.</p></>}
    {phase === "done" && <>
      <strong>Thank you. Your purchase is confirmed.</strong>
      <ul>{bought.map((row, index) => <li key={`${row.subject}-${index}`}>{describePurchase(row)}</li>)}</ul>
      <p>Everything it includes is open now. Paddle has emailed you a receipt.</p>
    </>}
    {phase === "signedOut" && <><strong>Sign in to see your purchase.</strong><p>You are signed out. Your payment is safe with Paddle: sign in with the same account you bought with and it will show here.</p></>}
    {phase === "delayed" && <>
      <strong>Your payment is taking longer than usual to appear.</strong>
      <p>If you were charged, it is safe: Paddle has it, and your access switches on as soon as it reaches us, which can take a few minutes. Reload this page shortly. If it is still missing after an hour, <a href="/en/contact">contact us</a> with the receipt from Paddle.</p>
    </>}
  </div>;
}
