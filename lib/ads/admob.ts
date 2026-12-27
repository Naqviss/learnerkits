import { Capacitor } from "@capacitor/core";

// The AdMob app ID is in android/app/src/main/AndroidManifest.xml.
export const adsSupported = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

let started: Promise<void> | null = null;
/** Loads and initialises AdMob once. Students, including under-13s: child-directed, G-rated ads. */
export async function admob() {
  const plugin = await import("@capacitor-community/admob");
  started ??= plugin.AdMob.initialize({ tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: plugin.MaxAdContentRating.General })
    .catch((error) => { started = null; throw error; });
  await started;
  return plugin;
}
