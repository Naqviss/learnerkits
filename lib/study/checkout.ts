"use client";
import { useEffect, useState } from "react";
import { openPaddleCheckout } from "@/lib/billing/paddle-client";
import { checkoutComingSoon, getBillingConfig, postWithSession, premiumEnabled } from "@/lib/billing/premium";
import type { StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import type { Billing } from "./pricing";

// Buying from the browser: is checkout open, start it, wait for the payment to be recorded, and open Paddle's billing page.
// The server (lib/billing/study.ts) decides the price and records what was bought; nothing here is trusted for either.

/** What the buy page asks the server to sell. The server re-checks every field and works out the price itself. */
export type PurchaseRequest =
  | { kind: "pass"; subjects: string[]; billing: Billing; board: string; level: string; /** "2027-may-jun"; required for "once". */ sitting?: string }
  | { kind: "package"; billing: Billing; subject: string; topics: string[]; name?: string };

export type CheckoutAvailability = {
  status: "loading" | "closed" | "open";
  /** True when Paddle is in test mode: test cards only, nothing real is charged. */
  sandbox: boolean;
};

/**
 * Whether the buy page can take a payment. It needs billing switched on (NEXT_PUBLIC_PREMIUM_ENABLED), the server to say its Paddle setup and
 * catalog are complete, and, on the live account, Paddle's approval (checkoutComingSoon). The test account needs no approval, so it opens as soon as
 * the server is ready; that is how checkout is tried without charging anyone.
 */
export function useCheckoutAvailability(): CheckoutAvailability {
  const [state, setState] = useState<CheckoutAvailability>({ status: premiumEnabled ? "loading" : "closed", sandbox: false });
  useEffect(() => {
    if (!premiumEnabled) return;
    let live = true;
    void getBillingConfig().then((config) => {
      if (!live) return;
      const open = Boolean(config?.study) && (config?.mode === "sandbox" || !checkoutComingSoon);
      setState({ status: open ? "open" : "closed", sandbox: config?.mode === "sandbox" });
    });
    return () => { live = false; };
  }, []);
  return state;
}

export type StartResult = { ok: true } | { ok: false; error: string };

const genericError = "Checkout could not be started. Please try again in a moment.";

/** Asks the server for a Paddle transaction and opens Paddle's checkout over the page. `returnTo` is the Exam Prep page to come back to after paying. */
export async function startCheckout(request: PurchaseRequest, returnTo: string): Promise<StartResult> {
  try {
    const { ok, status, data } = await postWithSession<{ transactionId?: string; successUrl?: string; clientToken?: string; sandbox?: boolean }>("/api/billing/checkout", { order: request, returnTo });
    if (ok && data.transactionId && data.successUrl && data.clientToken) {
      await openPaddleCheckout({ transactionId: data.transactionId, successUrl: data.successUrl, locale: "en", clientToken: data.clientToken, sandbox: data.sandbox === true });
      return { ok: true };
    }
    if (status === 401) return { ok: false, error: "Please sign in again, then try once more." };
    return { ok: false, error: data.error || genericError };
  } catch { return { ok: false, error: genericError }; }
}

/** Opens Paddle's customer portal (receipts, payment method, cancelling a monthly plan) in a new tab. */
export async function openBillingPortal(): Promise<StartResult> {
  try {
    const { ok, data } = await postWithSession<{ url?: string }>("/api/billing/portal", { scope: "study" });
    if (ok && data.url) { window.open(data.url, "_blank", "noopener,noreferrer"); return { ok: true }; }
    return { ok: false, error: data.error || "The billing page is unavailable. Please try again later." };
  } catch { return { ok: false, error: "The billing page is unavailable. Please try again later." }; }
}

// After paying, the purchase appears when Paddle's webhook reaches our server, usually within seconds. To know a purchase is *new*
// (a student who already has Chemistry and buys Physics), the page remembers what was active before checkout opened.
const baselineKey = "learnerkits-study-baseline";

/** A stable name for a purchase row, so before and after can be compared. */
export const purchaseSignature = (row: StudyEntitlementRow) => `${row.kind}:${row.subject}:${row.billing}:${row.ends_at ?? ""}:${(row.topics ?? []).length}`;

export function rememberBaseline(rows: readonly StudyEntitlementRow[]) {
  try { sessionStorage.setItem(baselineKey, JSON.stringify(rows.map(purchaseSignature))); } catch { /* blocked: any active purchase will count */ }
}
export function readBaseline(): string[] | null {
  try {
    const raw = sessionStorage.getItem(baselineKey);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : null;
  } catch { return null; }
}
export function clearBaseline() { try { sessionStorage.removeItem(baselineKey); } catch { /* ignore */ } }

/** The active purchases that were not there before checkout opened. With no baseline, every active purchase counts as new. */
export function newPurchases(active: readonly StudyEntitlementRow[], baseline: readonly string[] | null): StudyEntitlementRow[] {
  if (!baseline) return [...active];
  const before = [...baseline];
  return active.filter((row) => {
    const index = before.indexOf(purchaseSignature(row));
    if (index < 0) return true;
    before.splice(index, 1);
    return false;
  });
}
