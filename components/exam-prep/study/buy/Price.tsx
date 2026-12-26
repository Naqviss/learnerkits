import { useLaunchOffer } from "@/lib/study/launch";
import { formatPrice, launchCents, launchEndsOn, launchPercent } from "@/lib/study/pricing";
import { formatEnd } from "@/lib/study/sittings";
import s from "./buy.module.css";

/**
 * A price as the student sees it. While the launch offer runs: the regular price crossed out, then what they pay. `list` is the regular
 * (list) price in cents, the amount set in Paddle. Pass `tag` to add the "50% off" label. After the offer ends it is just the regular price.
 */
export function Price({ list, tag = false, className }: { list: number; tag?: boolean; className?: string }) {
  const offer = useLaunchOffer();
  if (!offer) return <span className={className}>{formatPrice(list)}</span>;
  return <>
    <del className={s.was}><span className={s.srOnly}>Regular price </span>{formatPrice(list)}</del>{" "}
    <span className={className}><span className={s.srOnly}>now </span>{formatPrice(launchCents(list))}</span>
    {tag && <> <span className={s.offTag}>{launchPercent}% off</span></>}
  </>;
}

/** What the crossed-out prices mean and when they stop: shown above prices while the launch offer runs, nothing after it. */
export function LaunchBanner() {
  if (!useLaunchOffer()) return null;
  return <p className={s.launch}><strong>Launch offer: {launchPercent}% off until {formatEnd(launchEndsOn)}.</strong> The crossed-out amount is the regular price, which applies to purchases made after that date; the amount beside it is what you pay now. On a monthly plan the lower price stays for as long as the plan runs.</p>;
}
