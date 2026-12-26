"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { usePremium } from "@/lib/billing/premium";
import { activeRows, passSubjectsOf } from "@/lib/billing/study-entitlement";
import { conceptMeta } from "@/lib/content/concepts";
import { conceptsOf, getStudySyllabus, leavesOf, unitsOf } from "@/lib/content/syllabus";
import { getBoard, getLevel, getSubject, liveSubjects, subjects } from "@/lib/exam-prep/catalog";
import { studyHref } from "@/lib/exam-prep/study";
import { featuresByMode, modeCan, type Feature, type StudyMode } from "@/lib/study/access";
import { openBillingPortal, rememberBaseline, startCheckout, useCheckoutAvailability } from "@/lib/study/checkout";
import type { StudyContext } from "@/lib/study/context";
import { useStudyEntitlements } from "@/lib/study/entitlements";
import { accessText, describePurchase } from "@/lib/study/purchaseText";
import { formatEnd, sittingsFrom } from "@/lib/study/sittings";
import {
  billingWords, billings, bundleMinSubjects, bundlePercent, cleanBuyChoice, formatPrice, launchPercent, packageTiers, priceSubjectPasses, sameChoice,
  subjectPassListCents, type Billing, type BuyChoice,
} from "@/lib/study/pricing";
import { useLaunchOffer } from "@/lib/study/launch";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { Notice } from "../../Notices";
import { Trail } from "../../Trail";
import { PackageBuilder } from "./PackageBuilder";
import { PackageLibrary, SavedPackages } from "./PackageLibrary";
import { LaunchBanner, Price } from "./Price";
import { PurchaseReturn } from "./PurchaseReturn";
import s from "./buy.module.css";

// The buying page: what a subject pass adds to the free plan, subject-pass cards with the two billing choices, a basket, and
// the route for students with no exam board (ready-made packages and a package builder). While checkout is closed nothing is
// charged, no checkout is opened and no account details are collected, and "Save my choice" keeps the selection in this browser.
// When checkout is open (lib/study/checkout.ts) the basket pays through Paddle: the server works out the price from its own
// catalog, and what was bought unlocks when Paddle's webhook records it.

/** Plain-words names for every feature the app gates (lib/study/access.ts). Typed as a Record so a new Feature cannot be forgotten. */
export const featureCopy: Record<Feature, { label: string; detail: string }> = {
  fullCourse: { label: "Every subtopic in the course", detail: "Lessons, worked examples and questions for the whole syllabus." },
  commandWords: { label: "Command word trainer", detail: "Practise what words such as “state”, “explain” and “evaluate” ask you to do." },
  gapFinder: { label: "Gap finder", detail: "Questions from across the syllabus that show what to revise first." },
  notes: { label: "Notes and highlights", detail: "Keep your own notes beside each lesson." },
  focusTimer: { label: "Focus timer", detail: "A timed study session with fewer distractions." },
  lowData: { label: "Low-data mode", detail: "Lighter pages for a slow or limited connection." },
  checklist: { label: "Syllabus checklist", detail: "Rate each subtopic red, amber or green against your board’s syllabus." },
  timetable: { label: "Exam timetable", detail: "Your own exam dates and a countdown." },
  paperPractice: { label: "Paper practice", detail: "Timed practice in the style of each paper." },
  graphSkills: { label: "Graph skills", detail: "Practise plotting and reading graphs." },
  readiness: { label: "Exam readiness estimate", detail: "An estimate from your own practice, not a predicted grade." },
  askTeacher: { label: "Ask a teacher", detail: "Planned: send a question and get a written answer back." },
};
/** Features that are in a plan on paper but not built yet. The table says so instead of showing a tick. */
const notOpenYet: Partial<Record<Feature, string>> = { askTeacher: "Not open yet" };
const columns: { mode: StudyMode; title: string }[] = [
  { mode: "free", title: "Free" },
  { mode: "buyer", title: "Subject pass" },
  { mode: "package", title: "Package (no board)" },
];

/** Every feature some plan has, in the order of featureCopy: the table is built from featuresByMode, so it cannot drift from what the app gates. */
export const tableFeatures = (Object.keys(featureCopy) as Feature[]).filter((feature) => (Object.keys(featuresByMode) as StudyMode[]).some((mode) => featuresByMode[mode].includes(feature)));

function planCell(mode: StudyMode, feature: Feature) {
  if (!modeCan(mode, feature)) {
    const note = feature === "fullCourse" && mode === "free" ? "First 2 subtopics" : mode === "package" ? "Needs a board" : null;
    return <><span className={note ? s.tick : s.dash} aria-hidden="true">{note && feature === "fullCourse" ? "◐" : "–"}</span><span className={s.srOnly}>Not included</span>{note && <span className={s.cellNote}>{note}</span>}</>;
  }
  if (notOpenYet[feature] && mode !== "free") return <><span className={s.dash} aria-hidden="true">…</span><span className={s.srOnly}>Planned</span><span className={s.cellNote}>{notOpenYet[feature]}</span></>;
  if (feature === "fullCourse" && mode === "package") return <><span className={s.tick} aria-hidden="true">✓</span><span className={s.srOnly}>Included</span><span className={s.cellNote}>Topics in the package</span></>;
  return <><span className={s.tick} aria-hidden="true">✓</span><span className={s.srOnly}>Included</span></>;
}

const planSentence = (mode: StudyMode, passSubject: string | null): string => {
  if (mode === "free") return "You are on the free plan: the first two subtopics of every course and the free study tools.";
  if (mode === "package") return "You are studying with a package, which opens the topics in it.";
  return passSubject
    ? `You have a ${passSubject} subject pass, so every ${passSubject} subtopic and study tool is open to you.`
    : "Your account already has everything a subject pass adds, through your LearnerKits Premium plan, so you do not need to buy anything.";
};

const liveIds = liveSubjects.map((subject) => subject.id);
const lockedSubjects = subjects.filter((subject) => subject.soon);

const questionsIn = (ids: string[]) => ids.reduce((sum, id) => sum + ((conceptMeta as Record<string, { questions: number } | undefined>)[id]?.questions ?? 0), 0);

export function BuyView({ ctx }: { ctx: StudyContext }) {
  const board = getBoard(ctx.course.board), level = getLevel(ctx.course.board, ctx.course.level), here = getSubject(ctx.course.subject);
  const [savedRaw, setSaved] = useStudyStore<BuyChoice | null>(ctx.userId, "buyChoice", null);
  const saved = cleanBuyChoice(savedRaw, liveIds);
  const [draft, setDraft] = useState<BuyChoice | null>(null);
  const [saveNote, setSaveNote] = useState("");
  const [packBilling, setPackBilling] = useState<Billing>("once");
  const [packMode, setPackMode] = useState<"library" | "build">("library");
  const availability = useCheckoutAvailability();
  const checkoutOpen = availability.status === "open";
  const entitlements = useStudyEntitlements();
  // LearnerKits Premium already includes everything a pass or package does, so there is nothing to sell to a subscriber.
  const premium = usePremium() === "premium";
  const ownedSubjects = passSubjectsOf(entitlements.rows);
  const purchases = activeRows(entitlements.rows);
  const [sitting, setSitting] = useState("");
  const [paying, setPaying] = useState(false);
  const [payNote, setPayNote] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const sittings = useMemo(() => sittingsFrom(ctx.course.board, new Date(), 4), [ctx.course.board]);

  const fallback: BuyChoice = { subjects: liveIds.includes(ctx.course.subject) ? [ctx.course.subject] : [], billing: "once" };
  const choice = draft ?? saved ?? fallback;
  const payable = choice.subjects.filter((id) => !ownedSubjects.has(id));
  const offer = useLaunchOffer();
  const basket = priceSubjectPasses(payable, choice.billing, offer);
  const unchanged = saved !== null && sameChoice(choice, saved);

  // What each pass covers for this student's own board and level, from the real syllabus trees.
  const covers = useMemo(() => Object.fromEntries(liveIds.map((id) => {
    const syllabus = ctx.syllabus.subject === id ? ctx.syllabus : getStudySyllabus(id, ctx.course.board, ctx.course.level);
    if (!syllabus) return [id, null];
    return [id, { syllabus, units: unitsOf(syllabus).length, subtopics: leavesOf(syllabus).length, questions: questionsIn(conceptsOf(syllabus)) }];
  })), [ctx.syllabus, ctx.course.board, ctx.course.level]);

  const update = (next: BuyChoice) => { setDraft(next); setSaveNote(""); };
  const toggle = (id: string) => update({ ...choice, subjects: choice.subjects.includes(id) ? choice.subjects.filter((other) => other !== id) : [...choice.subjects, id] });
  const words = billingWords.pass[choice.billing];
  const names = (ids: string[]) => ids.map((id) => getSubject(id)?.name ?? id).join(" and ");
  const needsSitting = choice.billing === "once" && !sittings.some((item) => item.id === sitting);
  const canCheckout = checkoutOpen && !premium && basket.count > 0 && !needsSitting && !paying;
  const passOwned = ownedSubjects.has(ctx.course.subject) ? (getSubject(ctx.course.subject)?.name ?? ctx.course.subject) : null;

  async function pay() {
    setPaying(true); setPayNote(null);
    rememberBaseline(purchases);
    const result = await startCheckout(
      { kind: "pass", subjects: payable, billing: choice.billing, board: ctx.course.board, level: ctx.course.level, ...(choice.billing === "once" ? { sitting } : {}) },
      studyHref({ ...ctx.course, view: "buy" }),
    );
    setPaying(false);
    if (!result.ok) setPayNote({ tone: "error", text: result.error });
  }
  async function manageBilling() {
    const result = await openBillingPortal();
    setPayNote(result.ok ? null : { tone: "error", text: result.error });
  }

  function saveChoice() {
    setSaved({ subjects: choice.subjects, billing: choice.billing, savedAt: new Date().toISOString() });
    setDraft(null);
    setSaveNote("Saved in this browser. Nothing was sent anywhere and nothing was charged.");
  }
  function forgetChoice() {
    setSaved(null); setDraft(null);
    setSaveNote("Your saved choice was removed from this browser.");
  }

  return <>
    <Trail items={[
      { name: board?.name ?? ctx.course.board, target: { board: ctx.course.board } },
      { name: level?.name ?? ctx.course.level, target: { board: ctx.course.board, level: ctx.course.level } },
      { name: here?.name ?? ctx.course.subject, target: ctx.course },
      { name: "Subject pass" },
    ]} />
    <header className={base.hero}>
      <span className="eyebrow">Subject pass · {board?.short} · {level?.name}</span>
      <h2>What a subject pass adds</h2>
      <p>A free account opens the first two subtopics of every course and the free study tools. A subject pass opens every subtopic and the exam tools. Compare the plans, choose the subjects you want and see what it would cost. Prices are in US dollars.</p>
    </header>

    {!checkoutOpen && <Notice><strong>Purchases are not open yet.</strong> Nothing on this page charges you, no card or account details are collected, and nothing you choose is sent anywhere. The prices show what a pass will cost when purchases open.</Notice>}
    {checkoutOpen && availability.sandbox && <div className={s.testMode}><Notice warn><strong>Test mode.</strong> Payments on this site go through Paddle’s test system, so use a test card and nothing real is charged. What you “buy” here unlocks only in this test setup.</Notice></div>}

    <p className={s.plan} role="note"><strong>Your plan today:</strong> <span>{planSentence(ctx.mode, passOwned)}</span></p>

    {purchases.length > 0 && <section className={s.purchases} aria-labelledby="buy-mine">
      <h3 id="buy-mine">What you have bought</h3>
      <ul>{purchases.map((row, index) => <li key={`${row.kind}-${row.subject}-${index}`}>{describePurchase(row)}</li>)}</ul>
      <button type="button" className="button" onClick={manageBilling}>Receipts and billing</button>
      {payNote && <p className={payNote.tone === "error" ? s.payError : s.status} role="status">{payNote.text}</p>}
    </section>}

    <div className={base.strip}>
      <div><span className="eyebrow">No exam board</span><strong>Not studying for a board exam?</strong><small>University, adult learners and other curricula can pick topics instead of a syllabus.</small></div>
      <a className="button" href="#no-board">See packages →</a>
    </div>

    <section className={s.section} aria-labelledby="buy-compare">
      <div className={s.sectionHead}>
        <span className="eyebrow">Free or subject pass</span>
        <h3 id="buy-compare">What each plan includes</h3>
        <p>This table is built from the same list the app uses to decide what is unlocked, so it always matches what you get.</p>
      </div>
      <div className={s.compareWrap} role="region" aria-label="Comparison of the free plan, a subject pass and a package" tabIndex={0}>
        <table className={s.compare}>
          <caption>Features by plan. A tick means included, a dash means not included.</caption>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: "left" }}>Feature</th>
              {columns.map((column) => <th scope="col" key={column.mode} data-yours={ctx.mode === column.mode}>{column.title}{ctx.mode === column.mode && <span>Your plan</span>}</th>)}
            </tr>
          </thead>
          <tbody>
            {tableFeatures.map((feature) => <tr key={feature}>
              <th scope="row">{featureCopy[feature].label}<small>{featureCopy[feature].detail}</small></th>
              {columns.map((column) => <td key={column.mode} data-yours={ctx.mode === column.mode}>{planCell(column.mode, feature)}</td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>

    <section className={s.section} aria-labelledby="buy-pass">
      <div className={s.sectionHead}>
        <span className="eyebrow">For your board</span>
        <h3 id="buy-pass">Choose your subject pass</h3>
        <p>One pass covers one subject for your board and level: {board?.name}, {level?.name}. If you change board later, the pass is for the new board and level instead.</p>
      </div>
      <LaunchBanner />
      <div className={s.billing} role="group" aria-label="How to pay for a subject pass">
        {billings.map((billing) => <button key={billing} type="button" aria-pressed={choice.billing === billing} onClick={() => update({ ...choice, billing })}>
          <strong>{billingWords.pass[billing].name}</strong>
          <span><Price list={subjectPassListCents[billing]} /> {billingWords.pass[billing].per}</span>
        </button>)}
      </div>
      <p className={s.billingNote}>{words.detail}</p>
      {choice.billing === "once" && <fieldset className={s.sittings}>
        <legend>Which exam is this pass for?</legend>
        {sittings.length === 0
          ? <p>We do not have exam dates for {board?.name ?? "this board"} yet, so the “until my exam” pass cannot be bought here. The monthly pass has no end date.</p>
          : <>
            <p>Access runs to the end of the month your exam series finishes, so the date shown is the day it stops. Pick the sitting you are preparing for.</p>
            <div className={s.sittingList}>
              {sittings.map((item) => <label key={item.id} className={s.sittingOption}>
                <input type="radio" name="sitting" value={item.id} checked={sitting === item.id} onChange={() => setSitting(item.id)} />
                <span>{item.label}<small>Access ends {formatEnd(item.endsOn)}</small></span>
              </label>)}
            </div>
          </>}
      </fieldset>}

      <div className={s.layout}>
        <div>
          <div className={s.cards}>
            {liveSubjects.map((subject) => {
              const cover = covers[subject.id];
              const owned = purchases.find((row) => row.kind === "pass" && row.subject === subject.id);
              const on = !owned && choice.subjects.includes(subject.id);
              return <article key={subject.id} className={s.card} data-selected={on} style={{ "--tint": subject.color } as CSSProperties} aria-labelledby={`pass-${subject.id}`}>
                <div className={s.cardTop}><span className={s.glyph} aria-hidden="true">{subject.icon}</span><h4 id={`pass-${subject.id}`}>{subject.name} subject pass</h4></div>
                {owned ? <span className={s.inBasket}>✓ You have this pass · {accessText(owned)}</span> : on && <span className={s.inBasket}>✓ In your basket</span>}
                {cover
                  ? <>
                    <p className={s.covers}><b>Covers:</b> {board?.short} {level?.name} {subject.name}{cover.syllabus.code ? ` ${cover.syllabus.code}` : ""}, {cover.syllabus.version}.</p>
                    <ul className={s.facts}>
                      <li>{cover.units} units and {cover.subtopics} subtopics in the order of your syllabus</li>
                      <li>{cover.questions} practice questions with explanations</li>
                      <li>The first two subtopics are free without a pass</li>
                    </ul>
                  </>
                  : <p className={s.cardNotice}>We do not have a {subject.name} course for {board?.short} {level?.name} yet, so a pass would have nothing to cover for your board and level. Try the packages below instead.</p>}
                <div className={s.priceRow}><Price list={subjectPassListCents[choice.billing]} className={s.price} tag /><span>{words.per}</span></div>
                <p className={s.priceBoth}><Price list={subjectPassListCents.once} /> {billingWords.pass.once.per}, or <Price list={subjectPassListCents.monthly} /> {billingWords.pass.monthly.per}.</p>
                <button type="button" className={`button ${on ? "" : "primary"}`} disabled={!cover || Boolean(owned)} onClick={() => toggle(subject.id)}>{owned ? "You have this pass" : on ? `Remove ${subject.name} pass` : `Add ${subject.name} pass`}</button>
              </article>;
            })}
          </div>
          <p className={s.locked}><strong>Not open yet:</strong> {names(lockedSubjects.map((subject) => subject.id))}. {lockedSubjects.length === 1 ? "It has" : "They have"} no lessons or questions built, so {lockedSubjects.length === 1 ? "it cannot" : "they cannot"} be added to a basket today.</p>
          {offer && <div className={s.bundle}>
            <strong>Three subjects or more: a further {bundlePercent}% off every pass</strong>
            <p>This is part of the launch offer and comes off the launch price. Our server adds this saving by itself when a basket has {bundleMinSubjects} or more subjects, so there is no code to type. On a monthly plan the saving repeats every month.</p>
            {liveSubjects.length < bundleMinSubjects
              ? <p><b>It cannot apply yet.</b> The saving needs {bundleMinSubjects} open subjects and only {liveSubjects.length} ({names(liveIds)}) {liveSubjects.length === 1 ? "is" : "are"} open today. It will count as soon as a third subject opens.</p>
              : basket.bundleApplied
                ? <p><b>Applied to your basket.</b></p>
                : <p>Your basket has {basket.count} {basket.count === 1 ? "subject" : "subjects"}. Add {basket.moreForBundle} more to get it.</p>}
          </div>}
        </div>

        <aside className={s.basket} aria-labelledby="buy-basket">
          <h4 id="buy-basket">Your basket</h4>
          <p className={s.basketFor}>{board?.short} {level?.name} · {billingWords.pass[choice.billing].name.toLowerCase()}</p>
          <div aria-live="polite">
            {basket.count === 0
              ? <p className={s.empty}>Add a subject pass to see the price.</p>
              : <>
                <ul className={s.lines} aria-label="Subjects in your basket">
                  {payable.map((id) => <li key={id}>
                    <span>{getSubject(id)?.name} pass<small>{billingWords.pass[choice.billing].name}</small></span>
                    <span style={{ textAlign: "right" }}><Price list={basket.listUnitCents} /><br /><button type="button" className={s.linkButton} onClick={() => toggle(id)} aria-label={`Remove ${getSubject(id)?.name} pass`}>Remove</button></span>
                  </li>)}
                </ul>
                <dl className={s.sum}>
                  {offer && <div><dt>Regular price</dt><dd>{formatPrice(basket.listSubtotalCents)}</dd></div>}
                  {offer && <div className={s.saving}><dt>Launch offer ({launchPercent}%)</dt><dd>−{formatPrice(basket.launchSavingCents)}</dd></div>}
                  {basket.bundleApplied && <div className={s.saving}><dt>Bundle saving ({basket.percentOff}% more)</dt><dd>−{formatPrice(basket.discountCents)}</dd></div>}
                  <div className={s.total}><dt>Total</dt><dd>{formatPrice(basket.totalCents)} {words.per}</dd></div>
                </dl>
              </>}
          </div>
          <div className={s.basketActions}>
            <button type="button" className="button" disabled={basket.count === 0 || unchanged} onClick={saveChoice}>{unchanged ? "Choice saved ✓" : "Save my choice"}</button>
            {checkoutOpen
              ? <button type="button" className="button primary" disabled={!canCheckout} onClick={pay}>{paying ? "Opening checkout…" : "Continue to payment"}</button>
              : <button type="button" className="button primary" disabled aria-describedby="buy-note">Checkout opens soon</button>}
            {checkoutOpen && premium && <p className={s.mini}>Your LearnerKits Premium plan already includes everything a subject pass adds, so there is nothing to buy.</p>}
            {checkoutOpen && !premium && basket.count > 0 && needsSitting && <p className={s.mini}>Choose your exam sitting above to continue.</p>}
            {saved && <button type="button" className={s.linkButton} onClick={forgetChoice}>Forget my saved choice</button>}
          </div>
          <div aria-live="polite">{saveNote && <p className={s.status}>{saveNote}</p>}</div>
          {checkoutOpen && <p className={s.basketNote}><strong>Secure payment by Paddle.</strong> You see the full price, with any tax for your country, before you pay. Paddle takes the payment and emails your receipt.</p>}
          {!purchases.length && payNote && <p className={payNote.tone === "error" ? s.payError : s.status} role="status">{payNote.text}</p>}
          {!checkoutOpen && <p className={s.basketNote} id="buy-note"><strong>Nothing is charged.</strong> Checkout is not open, so there is no payment step and no card, email or account details are collected here. “Save my choice” remembers your selection in this browser only; it is not sent to us.</p>}
          <p className={s.mini}>Read the <Link href="/en/refunds" className={s.linkButton}>refund policy</Link> and <Link href="/en/terms" className={s.linkButton}>terms</Link>.</p>
        </aside>
      </div>
    </section>

    <section className={s.section} id="no-board" aria-labelledby="buy-nobody">
      <div className={s.sectionHead}>
        <span className="eyebrow">No exam board</span>
        <h3 id="buy-nobody">Not studying for a board exam?</h3>
        <p>If you are at university, learning for yourself or following another curriculum, pick the topics you need instead of a board syllabus. Packages are sold in three sizes, by how many topics they hold. Choose a ready-made package or build your own from the Chemistry and Physics topic library.</p>
      </div>
      <LaunchBanner />
      <div className={s.billing} role="group" aria-label="How to pay for a package">
        {billings.map((billing) => <button key={billing} type="button" aria-pressed={packBilling === billing} onClick={() => setPackBilling(billing)}>
          <strong>{billingWords.package[billing].name}</strong>
          <span>{billingWords.package[billing].detail}</span>
        </button>)}
      </div>
      <div className={s.tierGrid} role="list" aria-label="Package sizes and prices">
        {packageTiers.map((tier) => <div key={tier.size} className={s.tier} role="listitem">
          <strong>{tier.name}</strong><small>{tier.range}</small>
          <b><Price list={tier.listCents[packBilling]} /></b> <span>{billingWords.package[packBilling].per}</span>
        </div>)}
      </div>
      {checkoutOpen && <Notice><strong>Packages are paid.</strong> Save a ready-made package or build your own, then press Buy on it in “Your packages”. A package opens exactly the topics it holds when you buy it.</Notice>}
      {!checkoutOpen && <Notice><strong>During the preview packages are free to build and study.</strong> The price shows what they will cost when purchases open. A saved package is a study plan kept in this browser only.</Notice>}

      <SavedPackages ctx={ctx} billing={packBilling} />

      <div className={s.modeTabs} role="group" aria-label="Package type">
        <button type="button" aria-pressed={packMode === "library"} onClick={() => setPackMode("library")}>Ready-made packages</button>
        <button type="button" aria-pressed={packMode === "build"} onClick={() => setPackMode("build")}>Build my own</button>
      </div>
      {packMode === "library" ? <PackageLibrary ctx={ctx} billing={packBilling} /> : <PackageBuilder ctx={ctx} billing={packBilling} />}
      <p className={s.mini}>Packages do not include the board tools (paper practice, syllabus checklist and exam timetable), because those need a board syllabus. See the table above. Any package of 13 topics or more is priced as the full subject library.</p>
    </section>
    <p className={s.mini}><Link href={studyHref(ctx.course)} className={s.linkButton}>Back to the course</Link></p>
  </>;
}
