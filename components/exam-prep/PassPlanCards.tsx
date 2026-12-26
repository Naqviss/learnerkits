"use client";

import Link from "next/link";
import { Price } from "@/components/exam-prep/study/buy/Price";
import { StudySignIn } from "@/components/exam-prep/StudySignIn";
import { useLaunchOffer } from "@/lib/study/launch";
import { formatPrice, launchEndsOn, launchPercent, packageTiers, subjectPassListCents, tierCents } from "@/lib/study/pricing";
import { formatEnd } from "@/lib/study/sittings";
import sales from "./sales.module.css";
import pricing from "@/app/[locale]/pricing/pricing.module.css";

// The subject pass and the no-board package, as plan cards on the public pages (the Exam Prep sales page and /en/pricing).
// Buying itself happens after sign-in, inside a course under "Plans and pricing"; these cards say what is sold, for how much and how to get there.
// Amounts come from lib/study/pricing.ts, so they cannot drift from what checkout charges.

const smallest = packageTiers[0];

function LaunchLine({ className }: { className: string }) {
  if (!useLaunchOffer()) return null;
  return <p className={className}>Launch offer: {launchPercent}% off until {formatEnd(launchEndsOn)}. The crossed-out amount is the regular price, which applies to purchases made after that date. A monthly plan bought during the offer keeps its lower price for as long as it runs.</p>;
}

const passPoints = [
  "Every subtopic of one subject, Chemistry or Physics, for your exam board and level: the lessons, worked examples and questions for the whole syllabus",
  "Timed paper practice in the style of each paper, and graph skills practice",
  "An exam readiness estimate worked out from your own answers",
  "Pay once and it lasts until your exam sitting, or pay monthly and stop whenever you like",
];

/** The subject pass as a card in the plans row of the Exam Prep sales page. */
export function ExamPrepPassCard() {
  return <article className={sales.plan}>
    <h3>Subject pass</h3>
    <p className={sales.price}><Price list={subjectPassListCents.monthly} tag /> <small>/month, or <Price list={subjectPassListCents.once} /> once, until your exam</small></p>
    <ul>{passPoints.map((point) => <li key={point}>{point}</li>)}</ul>
    <p className={sales.fine}>No exam board? A package opens just the topics you choose, from <Price list={smallest.listCents.monthly} /> a month or <Price list={smallest.listCents.once} /> for 6 months.</p>
    <div className={sales.planFoot}><StudySignIn label="Sign in to choose a pass" /></div>
    <p className={sales.fine}>After signing in, pick your board, level and subject, then open “Plans and pricing”. Billed in USD through Paddle, with any tax shown before you pay.</p>
    <LaunchLine className={sales.fine} />
  </article>;
}

/** The same offer as a card on /en/pricing. */
export function PricingPassCard() {
  const offer = useLaunchOffer();
  return <article className={pricing.card}>
    <span className={pricing.planLabel}>Exam Prep</span>
    <h3>Subject pass</h3>
    <p className={pricing.priceLine}><Price list={subjectPassListCents.monthly} /><small>/month</small></p>
    <p className={pricing.summary}>Or <Price list={subjectPassListCents.once} /> paid once, until your exam.</p>
    <ul>
      <li>Every subtopic of one subject, Chemistry or Physics, for your board and level</li>
      <li>Timed paper practice, graph skills and an exam readiness estimate</li>
      <li>No exam board? A package opens just the topics you choose: {packageTiers.map((tier) => `${tier.name} ${formatPrice(tierCents(tier, "once", offer))}`).join(", ")} for 6 months</li>
    </ul>
    <Link className="button" href="/en/exam-prep">See Exam Prep</Link>
    <LaunchLine className={pricing.fine} />
  </article>;
}
