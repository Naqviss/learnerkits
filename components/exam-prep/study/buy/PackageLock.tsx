"use client";

import Link from "next/link";
import { useState } from "react";
import { usePremium } from "@/lib/billing/premium";
import { activeRows, packageCoverage, type PackageCoverage } from "@/lib/billing/study-entitlement";
import { conceptMeta } from "@/lib/content/concepts";
import { studyHref } from "@/lib/exam-prep/study";
import { rememberBaseline, startCheckout, useCheckoutAvailability } from "@/lib/study/checkout";
import { useStudyEntitlements } from "@/lib/study/entitlements";
import { cleanConceptIds, type StudyPackage } from "@/lib/study/packages";
import { useLaunchOffer } from "@/lib/study/launch";
import { billingWords, billings, formatPrice, launchEndsOn, launchPercent, packageTier, tierCents, type Billing } from "@/lib/study/pricing";
import { formatEnd } from "@/lib/study/sittings";
import base from "../../examPrep.module.css";
import { Price } from "./Price";
import s from "./buy.module.css";

// Studying a no-board package is free while checkout is closed (a saved package is just a study plan kept in this browser). Once
// checkout is open a package opens only the topics that were paid for, so these screens say what is locked and let the student buy it.

export type PackageAccess = {
  status: "loading" | "ready";
  /** True once checkout is open: from then on a package must be paid for. */
  gated: boolean;
  coverage: PackageCoverage;
  /** The package's concept ids the student has paid for. */
  covered: ReadonlySet<string>;
};

export function usePackageAccess(pack: StudyPackage | undefined): PackageAccess {
  const availability = useCheckoutAvailability();
  const { status, rows } = useStudyEntitlements();
  const premium = usePremium();
  const ids = pack ? cleanConceptIds(pack.conceptIds, pack.subject) : [];
  // LearnerKits Premium already includes every subject and topic, so it opens every package too.
  const included = premium === "premium";
  const coverage = included ? { covered: ids, missing: [], complete: ids.length > 0 } : packageCoverage(rows, pack?.subject ?? "", ids);
  return {
    status: availability.status === "loading" || status === "loading" || premium === "unknown" ? "loading" : "ready",
    gated: availability.status === "open" && !included,
    coverage,
    covered: new Set(coverage.covered),
  };
}

const titleOf = (id: string) => (conceptMeta as Record<string, { title: string } | undefined>)[id]?.title ?? id;

/** The price choice and Buy button for one package. */
function PackageBuy({ pack, label }: { pack: StudyPackage; label: string }) {
  const { rows } = useStudyEntitlements();
  const [billing, setBilling] = useState<Billing>("once");
  const offer = useLaunchOffer();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const ids = cleanConceptIds(pack.conceptIds, pack.subject);
  const tier = packageTier(ids.length);

  async function buy() {
    setPaying(true); setError("");
    rememberBaseline(activeRows(rows));
    const result = await startCheckout({ kind: "package", billing, subject: pack.subject, topics: ids, name: pack.name }, studyHref({ package: pack.id }));
    setPaying(false);
    if (!result.ok) setError(result.error);
  }

  if (!tier) return null;
  return <div>
    <div className={s.billing} role="group" aria-label="How to pay for this package">
      {billings.map((option) => <button key={option} type="button" aria-pressed={billing === option} onClick={() => setBilling(option)}>
        <strong>{billingWords.package[option].name}</strong>
        <span><Price list={tier.listCents[option]} /> {billingWords.package[option].per}</span>
      </button>)}
    </div>
    <p className={s.billingNote}>{tier.name} package, {tier.range}. {billingWords.package[billing].detail} {offer && <>Launch offer: {launchPercent}% off the crossed-out regular price until {formatEnd(launchEndsOn)}.</>}</p>
    <div className={s.gateBuy}>
      <button type="button" className="button primary" disabled={paying} onClick={buy}>{paying ? "Opening checkout…" : `${label} · ${formatPrice(tierCents(tier, billing, offer))}`}</button>
      <Link className="button" href={studyHref()}>← Back to Exam Prep</Link>
    </div>
    {error && <p className={s.payError} role="status">{error}</p>}
  </div>;
}

/** Shown instead of a package nothing has been paid for. */
export function PackageLocked({ pack }: { pack: StudyPackage }) {
  const count = cleanConceptIds(pack.conceptIds, pack.subject).length;
  return <section className={base.gate} aria-label={`${pack.name} is not unlocked`}>
    <div className={base.gateIcon} aria-hidden="true">✦</div>
    <span className="eyebrow">Package · {pack.name}</span>
    <h2>Unlock this package</h2>
    <p>It holds {count} {count === 1 ? "topic" : "topics"}. Buying it opens exactly these topics with their lessons, practice questions and the study tools, with no exam board needed.</p>
    <PackageBuy pack={pack} label="Buy this package" />
  </section>;
}

/** Shown above a package that is partly paid for, e.g. when topics were added after buying it. */
export function PackagePartialNotice({ pack, coverage }: { pack: StudyPackage; coverage: PackageCoverage }) {
  const shown = coverage.missing.slice(0, 6).map(titleOf);
  return <section className={s.purchases} aria-label="Some topics are not paid for">
    <h3>{coverage.covered.length} of {coverage.covered.length + coverage.missing.length} topics are paid for</h3>
    <p className={s.mini}>The other {coverage.missing.length} stay locked until you buy this package as it is now: {shown.join(", ")}{coverage.missing.length > shown.length ? ` and ${coverage.missing.length - shown.length} more` : ""}. Remove them from the package to go back to exactly what you bought.</p>
    <PackageBuy pack={pack} label="Buy the package as it is" />
  </section>;
}

/** Shown in place of one locked topic of a partly paid package. */
export function TopicLocked({ pack, title }: { pack: StudyPackage; title: string }) {
  return <section className={base.gate} aria-label={`${title} is not unlocked`}>
    <div className={base.gateIcon} aria-hidden="true">✦</div>
    <span className="eyebrow">Package · {pack.name}</span>
    <h2>{title} is not in your purchase</h2>
    <p>You added this topic after buying the package. Buy the package as it is now to open it, or go back to the topics you have paid for.</p>
    <PackageBuy pack={pack} label="Buy the package as it is" />
  </section>;
}
