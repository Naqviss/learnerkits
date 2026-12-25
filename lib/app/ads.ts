import { Capacitor } from "@capacitor/core";

// AdMob banner for the Android app. The IDs below are Google's public TEST IDs: they show clearly
// labelled test ads and never earn money. Put your real IDs in .env.local (see docs in ADMOB.md) before releasing:
//   NEXT_PUBLIC_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY
// The matching AdMob *app* ID goes in android/app/src/main/AndroidManifest.xml (com.google.android.gms.APPLICATION_ID).
const TEST_BANNER = "ca-app-pub-3940256099942544/6300978111";
const LIVE_BANNER = "ca-app-pub-8975485796928825/7691899430"; // "banner" ad unit in the AdMob console
export const bannerUnitId = process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || LIVE_BANNER;
export const usingTestAds = bannerUnitId === TEST_BANNER; // flip bannerUnitId to TEST_BANNER while developing: never tap your own live ads
export const BANNER_HEIGHT = 50; // dp of a standard banner

export const adsSupported = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

/** Screens that show a banner. The 3D stages (Builder, Molecule) stay ad-free so nothing covers the model. */
export function screenShowsAds(pathname: string) {
  const p = pathname.replace(/\/$/, "");
  return /\/(molecule-kit|practice|periodic-table)$/.test(p) || /\/(en|[a-z]{2})$/.test(p);
}

let ready: Promise<boolean> | null = null;

/** Initialises AdMob once. Marks the app child-directed and asks for consent where the law needs it. */
export function startAds(): Promise<boolean> {
  if (!adsSupported()) return Promise.resolve(false);
  ready ??= (async () => {
    const { AdMob } = await import("@capacitor-community/admob");
    // The app is for students, including under-13s: no personalised ads, G-rated content only.
    await AdMob.initialize({ tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: "G" as never });
    try {
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === "REQUIRED") await AdMob.showConsentForm();
    } catch { /* consent form unavailable: continue with non-personalised, child-directed ads */ }
    return true;
  })().catch(() => false);
  return ready;
}

export async function showBanner(marginBottom: number) {
  if (!(await startAds())) return;
  const { AdMob, BannerAdSize, BannerAdPosition } = await import("@capacitor-community/admob");
  await AdMob.showBanner({
    adId: bannerUnitId,
    adSize: BannerAdSize.BANNER,
    position: BannerAdPosition.BOTTOM_CENTER,
    margin: marginBottom,
    isTesting: usingTestAds,
    npa: true,
  });
}

export async function hideBanner() {
  if (!adsSupported()) return;
  const { AdMob } = await import("@capacitor-community/admob");
  await AdMob.removeBanner().catch(() => {});
}

// ---------------------------------------------------------------- Interstitial
const TEST_INTERSTITIAL = "ca-app-pub-3940256099942544/1033173712";
const LIVE_INTERSTITIAL = "ca-app-pub-8975485796928825/9903129803"; // "bread ad" unit in the AdMob console
export const interstitialUnitId = process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || LIVE_INTERSTITIAL;
export const FIRST_INTERSTITIAL_MS = 60_000; // one minute after the app opens
export const REPEAT_INTERSTITIAL_MS = 5 * 60_000; // then at most once every five minutes

/** Loads the full-screen ad ahead of time so it appears instantly when its moment comes. */
export async function prepareInterstitial() {
  if (!(await startAds())) return false;
  const { AdMob } = await import("@capacitor-community/admob");
  await AdMob.prepareInterstitial({ adId: interstitialUnitId, isTesting: interstitialUnitId === TEST_INTERSTITIAL, npa: true });
  return true;
}

export async function showInterstitial() {
  const { AdMob } = await import("@capacitor-community/admob");
  await AdMob.showInterstitial();
}
