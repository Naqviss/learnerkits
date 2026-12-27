import { admob, adsSupported } from "@/lib/ads/admob";
import { restartAdClock } from "@/lib/ads/interstitial";

// Rewarded AdMob video that repairs a broken streak. The default unit is Google's public TEST unit:
// create a "Rewarded" ad unit in AdMob and set NEXT_PUBLIC_ADMOB_REWARDED_ID before release.
const TEST_REWARDED = "ca-app-pub-3940256099942544/5224354917";
const adId = process.env.NEXT_PUBLIC_ADMOB_REWARDED_ID || TEST_REWARDED;

export type AdResult = "rewarded" | "dismissed" | "unavailable";
export const rewardedAdsSupported = adsSupported;

export async function showRewardedAd(): Promise<AdResult> {
  if (!rewardedAdsSupported()) return "unavailable";
  try {
    const { AdMob, RewardAdPluginEvents } = await admob();
    await AdMob.prepareRewardVideoAd({ adId, isTesting: adId === TEST_REWARDED, npa: true });
    let earned = false;
    const handles: { remove: () => Promise<void> }[] = [];
    let finish: (result: AdResult) => void = () => {};
    const result = new Promise<AdResult>((resolve) => { finish = resolve; });
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true; }));
    handles.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish(earned ? "rewarded" : "dismissed")));
    handles.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish("unavailable")));
    AdMob.showRewardVideoAd().catch(() => finish("unavailable"));
    const outcome = await result;
    await Promise.all(handles.map((h) => h.remove()));
    restartAdClock(); // no second ad straight after this one
    return outcome;
  } catch {
    return "unavailable"; // offline, or no ad to show
  }
}
