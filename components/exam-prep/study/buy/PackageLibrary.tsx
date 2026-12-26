"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { usePremium } from "@/lib/billing/premium";
import { activeRows, packageCoverage } from "@/lib/billing/study-entitlement";
import { conceptMeta } from "@/lib/content/concepts";
import type { StudySubject } from "@/lib/content/types";
import { studyHref } from "@/lib/exam-prep/study";
import { getSubject, liveSubjects } from "@/lib/exam-prep/catalog";
import { rememberBaseline, startCheckout, useCheckoutAvailability } from "@/lib/study/checkout";
import type { StudyContext } from "@/lib/study/context";
import { useStudyEntitlements } from "@/lib/study/entitlements";
import { levelNames } from "@/lib/study/packageBuilder";
import { readyPackages, readyPackagesFor, readyToStudyPackage, type ReadyPackage } from "@/lib/study/packageCatalog";
import { asPackageList, cleanConceptIds, removePackage, savePackage, usePackages, type StudyPackage } from "@/lib/study/packages";
import { useLaunchOffer } from "@/lib/study/launch";
import { billingWords, formatPrice, launchPercent, packageTier, tierCents, type Billing } from "@/lib/study/pricing";
import base from "../../examPrep.module.css";
import s from "./buy.module.css";

const subjectTint = (subject: string) => getSubject(subject)?.color;
const titleOf = (id: string) => (conceptMeta as Record<string, { title: string; level: keyof typeof levelNames } | undefined>)[id];

/** "Starter · $9 for 6 months" for a package of this many topics: what the student pays during the launch offer, and the list price it is taken from. */
export function packagePriceText(topicCount: number, billing: Billing, offer = true) {
  const tier = packageTier(topicCount);
  if (!tier) return null;
  return { tier, price: formatPrice(tierCents(tier, billing, offer)), was: offer ? formatPrice(tier.listCents[billing]) : null, per: billingWords.package[billing].per };
}

/** The ready-made packages, with the reason each topic is in them. Saving one makes it a local study plan the student can open and study. */
export function PackageLibrary({ ctx, billing }: { ctx: StudyContext; billing: Billing }) {
  const offer = useLaunchOffer();
  const [stored] = usePackages(ctx.userId);
  const packages = asPackageList(stored);
  const [filter, setFilter] = useState<"all" | StudySubject>("all");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string; id?: string } | null>(null);
  const shown = filter === "all" ? readyPackages : readyPackagesFor(filter);
  const isSaved = (id: string) => packages.some((pack) => pack.id === id);

  function save(ready: ReadyPackage) {
    const result = savePackage(ctx.userId, readyToStudyPackage(ready));
    setMessage(result.ok
      ? { tone: "ok", text: `Saved “${ready.name}” as a study plan in this browser.`, id: ready.id }
      : { tone: "error", text: result.reason });
  }
  function remove(ready: ReadyPackage) {
    removePackage(ctx.userId, ready.id);
    setMessage({ tone: "ok", text: `Removed “${ready.name}” from your packages.` });
  }

  return <div>
    <div className={s.subjectTabs} role="group" aria-label="Show packages for">
      <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All subjects</button>
      {liveSubjects.map((subject) => <button key={subject.id} type="button" aria-pressed={filter === subject.id} onClick={() => setFilter(subject.id as StudySubject)}>{subject.name}</button>)}
    </div>
    <div className={s.packs}>
      {shown.map((ready) => {
        const subject = getSubject(ready.subject);
        const price = packagePriceText(ready.topics.length, billing, offer)!;
        const saved = isSaved(ready.id);
        return <article key={ready.id} className={s.pack} data-saved={saved} style={{ "--tint": subjectTint(ready.subject) } as CSSProperties} aria-labelledby={`pack-${ready.id}`}>
          <div className={s.packTop}>
            <span className={base.badge}>{subject?.name} · {ready.topics.length} topics</span>
            {saved && <span className={s.inBasket}>✓ Saved</span>}
          </div>
          <h4 id={`pack-${ready.id}`}>{ready.name}</h4>
          <p className={s.who}>For: {ready.forWho}</p>
          <p>{ready.description}</p>
          <details className={s.why}>
            <summary>Why each topic is here ({ready.topics.length})</summary>
            <ol>
              {ready.topics.map((topic) => {
                const meta = titleOf(topic.id);
                return <li key={topic.id}><strong>{meta?.title ?? topic.id}</strong>{meta && <small>{levelNames[meta.level]}</small>}<small>{topic.why}</small></li>;
              })}
            </ol>
          </details>
          <div className={s.packFoot}>
            <div className={s.packPrice}><b>{price.price}</b><span>{price.tier.name} · {price.per}</span></div>
            <div className={s.packActions}>
              {saved
                ? <>
                  <Link className="button primary" href={studyHref({ package: ready.id })}>Study this package →</Link>
                  <button type="button" className={`button ${s.buttonSmall}`} onClick={() => remove(ready)}>Remove</button>
                </>
                : <button type="button" className="button" onClick={() => save(ready)}>Save as my study plan</button>}
            </div>
          </div>
        </article>;
      })}
    </div>
    <p className={s.mini}>Ready-made packages are LearnerKits’ own suggestions. None is tied to a university, a course or an exam board, so compare one with your own course outline before relying on it.</p>
    <div aria-live="polite">{message && <p className={s.status} data-tone={message.tone}>{message.text}{message.id && <> <Link href={studyHref({ package: message.id })}>Study it now →</Link></>}</p>}</div>
  </div>;
}

/**
 * The packages this student has saved in this browser, each with a link to study it. While checkout is closed it shows what a package will
 * cost when purchases open; once checkout is open it shows what is paid for and offers Buy on the rest.
 */
export function SavedPackages({ ctx, billing }: { ctx: StudyContext; billing: Billing }) {
  const offer = useLaunchOffer();
  const [stored] = usePackages(ctx.userId);
  const [message, setMessage] = useState("");
  const availability = useCheckoutAvailability();
  const open = availability.status === "open";
  const { rows } = useStudyEntitlements();
  const included = usePremium() === "premium";
  const [paying, setPaying] = useState<string | null>(null);
  const [payError, setPayError] = useState("");
  const list: StudyPackage[] = asPackageList(stored);
  function remove(pack: StudyPackage) {
    removePackage(ctx.userId, pack.id);
    setMessage(`Removed “${pack.name}”.`);
  }
  async function buy(pack: StudyPackage) {
    setPaying(pack.id); setPayError("");
    rememberBaseline(activeRows(rows));
    const result = await startCheckout(
      { kind: "package", billing, subject: pack.subject, topics: cleanConceptIds(pack.conceptIds, pack.subject), name: pack.name },
      studyHref({ package: pack.id }),
    );
    setPaying(null);
    if (!result.ok) setPayError(result.error);
  }
  return <div>
    <div className={s.savedHead}><h4>Your packages{list.length ? ` (${list.length})` : ""}</h4></div>
    {list.length === 0
      ? <p className={s.empty}>You have no packages yet. Save a ready-made one or build your own below, and it will appear here to study.</p>
      : <ul className={s.saved}>
        {list.map((pack) => {
          const ids = cleanConceptIds(pack.conceptIds, pack.subject);
          const count = ids.length;
          const price = packagePriceText(count, billing, offer);
          const coverage = included ? { covered: ids, missing: [], complete: true } : packageCoverage(rows, pack.subject, ids);
          return <li key={pack.id}>
            <div>
              <strong>{pack.name}</strong>
              <small>{getSubject(pack.subject)?.name ?? pack.subject} · {count} {count === 1 ? "topic" : "topics"} · {pack.custom ? "built by you" : "ready-made"}{price && !open ? ` · ${price.tier.name}, ${price.price} ${price.per}${price.was ? ` (${launchPercent}% off ${price.was})` : ""} when purchases open` : ""}</small>
              {open && <small>{coverage.complete ? (included ? "✓ Included in your Premium plan." : "✓ Paid: every topic is open.") : coverage.covered.length ? `${coverage.covered.length} of ${count} topics are paid for.` : price ? `${price.tier.name}: ${price.price} ${price.per}${price.was ? ` (${launchPercent}% off ${price.was})` : ""}.` : ""}</small>}
              {pack.goal && <small>Goal: {pack.goal}</small>}
            </div>
            <div className={s.packActions}>
              {open && !coverage.complete && <button type="button" className="button primary" disabled={paying !== null} onClick={() => buy(pack)} aria-label={`Buy ${pack.name}`}>{paying === pack.id ? "Opening checkout…" : price ? `Buy ${price.price}` : "Buy"}</button>}
              <Link className={open && !coverage.complete ? "button" : "button primary"} href={studyHref({ package: pack.id })} aria-label={`Study ${pack.name}`}>Study →</Link>
              <button type="button" className={`button ${s.buttonSmall}`} onClick={() => remove(pack)} aria-label={`Remove ${pack.name}`}>Remove</button>
            </div>
          </li>;
        })}
      </ul>}
    <div aria-live="polite">{message && <p className={s.status}>{message}</p>}</div>
    {payError && <p className={s.payError} role="status">{payError}</p>}
  </div>;
}
