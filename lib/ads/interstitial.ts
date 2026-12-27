import { admob, adsSupported } from "./admob";
import { adFree } from "./premium";

// A full-screen ad at most once every two minutes, and only at a natural break (changing screen,
// finishing a lesson). Google Play removes apps whose full-screen ads interrupt what someone is doing.
// The default unit is Google's public TEST unit: set NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID before release.
const TEST_INTERSTITIAL = "ca-app-pub-3940256099942544/1033173712";
const adId = process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || TEST_INTERSTITIAL;
export const AD_GAP_MS = 2 * 60_000;

/** Pure: has enough time passed since the app opened or the last ad? */
export const adDue = (since: number, now: number) => now - since >= AD_GAP_MS;

let since = Date.now(), ready = false, loading = false;
export const restartAdClock = () => { since = Date.now(); };

/** Loads the next ad ahead of time, so it appears at once at the break and never late. */
export async function prepareInterstitial() {
  if (!adsSupported() || adFree() || ready || loading) return;
  loading = true;
  try {
    const { AdMob } = await admob();
    await AdMob.prepareInterstitial({ adId, isTesting: adId === TEST_INTERSTITIAL, npa: true });
    ready = true;
  } catch { /* offline or no ad: tried again later */ }
  loading = false;
}

export async function showAdAtBreak() {
  if (!ready || adFree() || !adDue(since, Date.now())) return;
  ready = false;
  restartAdClock();
  try { await (await admob()).AdMob.showInterstitial(); } catch { /* the ad could not be shown */ }
}
