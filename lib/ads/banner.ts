import { admob } from "./admob";

// The AdMob banner along the very bottom of the app, under the tab bar.
// The default unit is Google's public TEST unit: set NEXT_PUBLIC_ADMOB_BANNER_ID before release.
const TEST_BANNER = "ca-app-pub-3940256099942544/6300978111";
const adId = process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || TEST_BANNER;
const GAP = 4; // keeps a little space between the tab buttons and the ad, to avoid accidental taps

let state: "none" | "shown" | "hidden" = "none";
let queue: Promise<unknown> = Promise.resolve();

/** Page space for a banner of this height, in CSS pixels. 0 gives the space back. */
function reserve(height: number) {
  const root = document.documentElement;
  if (height > 0) { root.style.setProperty("--ad-h", `${height + GAP}px`); root.dataset.ad = ""; }
  else { root.style.removeProperty("--ad-h"); delete root.dataset.ad; }
}

let listening = false, height = 0;

async function apply(wanted: boolean) {
  if (wanted === (state === "shown")) return;
  const { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize } = await admob();
  if (!listening) {
    listening = true;
    // No ad (offline, no fill) means no empty strip: space is reserved only once an ad has a size.
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (size) => {
      if (size.height > 0) height = size.height;
      reserve(state === "shown" ? size.height : 0);
    });
    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => { state = "none"; reserve(0); void AdMob.removeBanner().catch(() => {}); });
  }
  if (!wanted) { state = "hidden"; reserve(0); await AdMob.hideBanner(); return; }
  if (state === "hidden") { state = "shown"; await AdMob.resumeBanner(); reserve(height); return; }
  state = "shown";
  await AdMob.showBanner({ adId, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: adId === TEST_BANNER, npa: true });
}

/** Shows or hides the banner. Calls run one after another, so quick changes cannot cross. */
export function setBanner(wanted: boolean) {
  queue = queue.then(() => apply(wanted)).catch(() => { state = "none"; reserve(0); });
}
