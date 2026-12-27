import { useEffect, useState } from "react";
import { adsSupported } from "./admob";

// "Ad-free" subscription through Google Play Billing. In Play Console create a subscription with this
// product ID and at least one base plan (for example monthly and yearly). Prices come from Play.
export const AD_FREE_ID = "ad_free";
const KEY = "learnerkits-ad-free-v1";
const EVENT = "learnerkits-ad-free";

export type Plan = { id: string; offerToken?: string; price: string; period: string };

/** Cached on the device, so subscribers see no ads while offline or before Play answers. */
export function adFree(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
function remember(active: boolean) {
  if (active === adFree()) return;
  try { if (active) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useAdFree() {
  const [value, setValue] = useState(false);
  useEffect(() => {
    const sync = () => setValue(adFree());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return value;
}

/** Pure: does this list from Play hold a paid subscription? purchaseState "1" is paid; "2" is still pending. */
export const hasAdFree = (purchases: { productIdentifier: string; purchaseState?: string }[]) =>
  purchases.some((p) => p.productIdentifier === AD_FREE_ID && p.purchaseState === "1");

/** Pure: "month", "3 months", "year". */
export function periodName(period?: { numberOfUnits: number; unit: number; unitString?: string }) {
  if (!period) return "";
  const unit = period.unitString ?? ["day", "week", "month", "year"][period.unit] ?? "";
  return period.numberOfUnits > 1 ? `${period.numberOfUnits} ${unit}s` : unit;
}

const billing = () => import("@capgo/native-purchases");

/**
 * Asks Google Play whether the subscription is still running (renewed, cancelled and expired, new phone).
 * If Play cannot be reached the saved answer stays.
 */
export async function refreshAdFree(): Promise<boolean> {
  if (!adsSupported()) return false;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await billing();
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
    // Play refunds a purchase nobody acknowledged within 3 days (one that was pending when it was made).
    for (const p of purchases) {
      if (p.purchaseState === "1" && p.isAcknowledged === false && p.purchaseToken) await NativePurchases.acknowledgePurchase({ purchaseToken: p.purchaseToken });
    }
    remember(hasAdFree(purchases));
  } catch { /* offline or no Play billing */ }
  return adFree();
}

/** The base plans set up in Play Console, with Play's own price text. Empty until the product is active. */
export async function adFreePlans(): Promise<Plan[]> {
  const { NativePurchases, PURCHASE_TYPE } = await billing();
  const { products } = await NativePurchases.getProducts({ productIdentifiers: [AD_FREE_ID], productType: PURCHASE_TYPE.SUBS });
  return products.filter((p) => !p.offerId).map((p) => ({ id: p.identifier, offerToken: p.offerToken, price: p.priceString, period: periodName(p.subscriptionPeriod) }));
}

/** Opens Google Play's purchase screen. Resolves with a message to show, or "" if the person backed out. */
export async function subscribe(plan: Plan): Promise<string> {
  const { NativePurchases, PURCHASE_TYPE } = await billing();
  try {
    await NativePurchases.purchaseProduct({ productIdentifier: AD_FREE_ID, planIdentifier: plan.id, offerToken: plan.offerToken, productType: PURCHASE_TYPE.SUBS });
  } catch (error) {
    if ((error as { code?: string }).code === "USER_CANCELED") return "";
    return (await refreshAdFree()) ? "You already have it. Ads are off." : "The purchase did not go through. You have not been charged.";
  }
  return (await refreshAdFree()) ? "Thank you! Ads are off." : "Your payment is pending. Ads turn off once Google confirms it.";
}

export async function manageSubscription() {
  const { NativePurchases } = await billing();
  await NativePurchases.manageSubscriptions();
}
