import { adsSupported } from "./ads";

// One-time "Remove ads" purchase through Google Play Billing (cordova-plugin-purchase, no third-party service).
// Create a one-time product with this ID in Play Console › Monetise › In-app products, and activate it.
export const REMOVE_ADS_ID = "remove_ads";
const KEY = "learnerkits-ads-removed-v1";
export const ADS_REMOVED_EVENT = "learnerkits-ads-removed";

/** Cached on the device, so ads stay off even when offline or before Play answers. */
export function adsRemoved(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
function markRemoved() {
  try { localStorage.setItem(KEY, "1"); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(ADS_REMOVED_EVENT));
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function plugin(): Promise<any> {
  for (let i = 0; i < 40; i++) { // the plugin attaches itself once the native side is ready
    const found = (window as any).CdvPurchase;
    if (found) return found;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Google Play billing is not available.");
}

let started: Promise<any> | null = null;
function start(): Promise<any> {
  started ??= (async () => {
    const { store, ProductType, Platform } = await plugin();
    store.register([{ id: REMOVE_ADS_ID, type: ProductType.NON_CONSUMABLE, platform: Platform.GOOGLE_PLAY }]);
    // Without a receipt server, an approved purchase is acknowledged straight away (Play refunds unacknowledged ones after 3 days).
    store.when().approved((t: any) => { if (t.products.some((p: any) => p.id === REMOVE_ADS_ID)) markRemoved(); t.finish(); });
    store.when().finished((t: any) => { if (t.products.some((p: any) => p.id === REMOVE_ADS_ID)) markRemoved(); });
    await store.initialize([Platform.GOOGLE_PLAY]);
    if (store.owned(REMOVE_ADS_ID)) markRemoved();
    return { store, Platform };
  })();
  started.catch(() => { started = null; });
  return started;
}

/** Checks Google Play for an earlier purchase (new phone, reinstall). Safe to call on every launch. */
export async function checkPurchase() {
  if (!adsSupported() || adsRemoved()) return;
  await start().catch(() => {});
}

/** Price text from Play, e.g. "$2.99", or null if the product is not set up yet. */
export async function removeAdsPrice(): Promise<string | null> {
  const { store } = await start();
  return store.get(REMOVE_ADS_ID)?.getOffer()?.pricing?.price ?? null;
}

/** Opens Google Play's purchase sheet. Resolves "bought", "cancelled" or an error message. */
export async function buyRemoveAds(): Promise<"bought" | "cancelled" | string> {
  const { store } = await start();
  const offer = store.get(REMOVE_ADS_ID)?.getOffer();
  if (!offer) return "The purchase is not available yet. Please try again later.";
  const error = await store.order(offer);
  if (error) return error.code === 6777006 ? "cancelled" : error.message || "The purchase did not go through.";
  return "bought";
}

export async function restorePurchase(): Promise<boolean> {
  const { store } = await start();
  await store.restorePurchases();
  return adsRemoved();
}
