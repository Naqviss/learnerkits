"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ConceptLevel, StudySubject } from "@/lib/content/types";
import { getSubject, liveSubjects } from "@/lib/exam-prep/catalog";
import { studyHref } from "@/lib/exam-prep/study";
import type { StudyContext } from "@/lib/study/context";
import {
  conceptIndex, conceptLevels, draftProblem, filterConcepts, groupByUnit, levelHints, levelNames, maxGoalLength, newCustomPackage, orderPicks, unitNames,
} from "@/lib/study/packageBuilder";
import { useCheckoutAvailability } from "@/lib/study/checkout";
import { useLaunchOffer } from "@/lib/study/launch";
import { readyPackages } from "@/lib/study/packageCatalog";
import { asPackageList, maxPackageNameLength, savePackage, usePackages } from "@/lib/study/packages";
import { billingWords, formatPrice, packageListPrice, packageTier, tierCents, tierOutlook, type Billing } from "@/lib/study/pricing";
import { Price } from "./Price";
import s from "./buy.module.css";

const subjectIds: StudySubject[] = ["chemistry", "physics"];
const subjectName = (subject: StudySubject) => getSubject(subject)?.name ?? subject;

/**
 * Build a package from the topic library: search and filter the topics of Chemistry or Physics, tick the ones you want, see the
 * size and price update, name it and save it. While purchases are off a saved package is a local study plan.
 */
export function PackageBuilder({ ctx, billing }: { ctx: StudyContext; billing: Billing }) {
  const checkoutOpen = useCheckoutAvailability().status === "open";
  const offer = useLaunchOffer();
  const open = liveSubjects.map((subject) => subject.id).filter((id): id is StudySubject => id === "chemistry" || id === "physics");
  const [subject, setSubject] = useState<StudySubject>(open.includes(ctx.syllabus.subject) ? ctx.syllabus.subject : open[0] ?? "chemistry");
  const [picks, setPicks] = useState<Record<StudySubject, string[]>>({ chemistry: [], physics: [] });
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<ConceptLevel | "all">("all");
  const [unit, setUnit] = useState("all");
  const [name, setName] = useState<string | null>(null);
  const [goal, setGoal] = useState("");
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string; id?: string } | null>(null);
  const [stored] = usePackages(ctx.userId);
  const packages = asPackageList(stored);

  const all = useMemo(() => conceptIndex(subject), [subject]);
  const units = useMemo(() => unitNames(subject, level), [subject, level]);
  const shown = useMemo(() => filterConcepts(all, { query, level, unit }), [all, query, level, unit]);
  const groups = useMemo(() => groupByUnit(shown), [shown]);
  const picked = useMemo(() => new Set(picks[subject]), [picks, subject]);
  const ordered = useMemo(() => orderPicks(subject, picks[subject]), [subject, picks]);
  const byId = useMemo(() => new Map(all.map((concept) => [concept.id, concept])), [all]);

  const count = ordered.length;
  const tier = packageTier(count);
  const listPrice = packageListPrice(count, billing);
  const outlook = tierOutlook(count, billing, offer);
  const per = billingWords.package[billing].per;
  const defaultName = `My ${subjectName(subject)} package`;

  function changeSubject(next: StudySubject) {
    setSubject(next); setQuery(""); setLevel("all"); setUnit("all"); setName(null); setResult(null);
  }
  function toggle(id: string) {
    setResult(null);
    setPicks((previous) => ({ ...previous, [subject]: previous[subject].includes(id) ? previous[subject].filter((other) => other !== id) : [...previous[subject], id] }));
  }
  function save() {
    const draft = { subject, name: name ?? defaultName, goal, conceptIds: picks[subject] };
    const problem = draftProblem(draft);
    if (problem) { setResult({ tone: "error", text: problem }); return; }
    const taken = [...packages.map((pack) => pack.id), ...readyPackages.map((pack) => pack.id)];
    const pack = newCustomPackage(draft, taken);
    const saved = savePackage(ctx.userId, pack);
    if (!saved.ok) { setResult({ tone: "error", text: saved.reason }); return; }
    setPicks((previous) => ({ ...previous, [subject]: [] }));
    setName(null); setGoal("");
    setResult({ tone: "ok", text: `Saved “${saved.pack.name}” (${saved.pack.conceptIds.length} ${saved.pack.conceptIds.length === 1 ? "topic" : "topics"}) as a study plan in this browser.`, id: saved.pack.id });
  }

  return <div className={s.builder}>
    <div className={s.builderMain}>
      <h4>1. Choose your topics</h4>
      <div className={s.subjectTabs} role="group" aria-label="Subject">
        {subjectIds.filter((id) => open.includes(id)).map((id) => <button key={id} type="button" aria-pressed={subject === id} onClick={() => changeSubject(id)}>{subjectName(id)}</button>)}
      </div>
      <p className={s.mini}>A package holds topics from one subject. Your ticks are kept for each subject while you switch.</p>

      <div className={s.filters}>
        <label className={s.field}>
          <span>Search topics</span>
          <input type="search" value={query} placeholder={subject === "chemistry" ? "e.g. titration, equilibrium" : "e.g. circuits, momentum"} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className={s.filterRow} role="group" aria-label="How far a topic goes">
          <span>Depth</span>
          <button type="button" className={s.chipButton} aria-pressed={level === "all"} onClick={() => { setLevel("all"); setUnit("all"); }}>All</button>
          {conceptLevels.map((value) => <button key={value} type="button" className={s.chipButton} aria-pressed={level === value} onClick={() => { setLevel(value); setUnit("all"); }}>{levelNames[value]}</button>)}
        </div>
        {level !== "all" && <p className={s.mini} style={{ margin: 0 }}>{levelNames[level]}: {levelHints[level]} Depth is how far a topic goes, not an exam board.</p>}
        <label className={s.field}>
          <span>Unit</span>
          <select value={unit} onChange={(event) => setUnit(event.target.value)}>
            <option value="all">All units ({units.length})</option>
            {units.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>

      <p className={s.liveBar} role="status" aria-live="polite">
        {count === 0
          ? <>No topics picked yet. The size and price update as you tick topics. Showing {shown.length} of {all.length} topics.</>
          : <><b>{count} {count === 1 ? "topic" : "topics"}</b> · {tier?.name} ({tier?.range}) · <b>{listPrice !== null ? <Price list={listPrice} tag /> : ""}</b> {per}
            {outlook && outlook.roomLeft !== null && outlook.roomLeft > 0 && <> · room for {outlook.roomLeft} more at this price</>}
            {outlook && outlook.roomLeft === null && <> · this is the top size, so more topics do not raise the price</>}
            {outlook?.crossesOnNext && outlook.next && <span className={s.warn}><span aria-hidden="true">⚠</span><span><b>One more topic changes the price.</b> Adding another topic moves this package from {tier?.name} ({formatPrice(tierCents(tier!, billing, offer))}) to {outlook.next.name} ({formatPrice(tierCents(outlook.next, billing, offer))}), which is {formatPrice(outlook.stepCents)} more {per}.</span></span>}
          </>}
      </p>

      <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <legend className={s.srOnly}>Topics to include in the package</legend>
        <div className={s.listBox} tabIndex={0} aria-label={`${subjectName(subject)} topics, ${shown.length} shown`}>
          {groups.map((group) => <div key={group.unit} role="group" aria-label={group.unit}>
            <div className={s.unitHead}><span>{group.unit}</span><small>{group.concepts.length} {group.concepts.length === 1 ? "topic" : "topics"}</small></div>
            {group.concepts.map((concept) => {
              const on = picked.has(concept.id);
              return <label key={concept.id} className={s.pick} data-on={on}>
                <input type="checkbox" checked={on} onChange={() => toggle(concept.id)} />
                <span className={s.pickTitle}>{concept.title}<small>{levelNames[concept.level]} · {concept.questions} practice questions</small></span>
              </label>;
            })}
          </div>)}
          {shown.length === 0 && <p className={s.empty} style={{ padding: 16 }}>No topic matches. Try fewer words, or set Depth and Unit back to All.</p>}
        </div>
      </fieldset>
    </div>

    <aside className={s.builderSide} aria-labelledby="builder-side">
      <div>
        <h4 id="builder-side">2. Name and save</h4>
        <p className={s.mini} style={{ marginTop: 0 }}>{count === 0 ? "Nothing picked yet." : `${count} ${count === 1 ? "topic" : "topics"} picked, in the order they will be studied:`}</p>
      </div>
      {count > 0 && <>
        <ul className={s.chips} aria-label="Picked topics">
          {ordered.map((id) => <li key={id}>{byId.get(id)?.title ?? id}<button type="button" onClick={() => toggle(id)} aria-label={`Remove ${byId.get(id)?.title ?? id}`}>×</button></li>)}
        </ul>
        <button type="button" className={`button ${s.buttonSmall}`} onClick={() => { setPicks((previous) => ({ ...previous, [subject]: [] })); setResult(null); }}>Clear my picks</button>
      </>}
      <label className={s.field}>
        <span>Package name</span>
        <input value={name ?? defaultName} maxLength={maxPackageNameLength} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className={s.field}>
        <span>Your goal (optional)</span>
        <textarea value={goal} maxLength={maxGoalLength} placeholder="e.g. Year 1 pharmacy, or a retake in June" onChange={(event) => setGoal(event.target.value)} />
        <small>{goal.length} of {maxGoalLength} characters</small>
      </label>
      <button type="button" className="button primary" disabled={count === 0} onClick={save}>Save package</button>
      {count === 0 && <p className={s.mini} style={{ margin: 0 }}>Pick at least one topic to save.</p>}
      {!checkoutOpen && <p className={s.basketNote}><strong>During the preview packages are free to build and study.</strong> The price shows what a package will cost when purchases open. Saving keeps it in this browser only; nothing is sent and nothing is charged.</p>}
      <div aria-live="polite">{result && <p className={s.status} data-tone={result.tone}>{result.text}{result.id && <> <Link href={studyHref({ package: result.id })}>Study it now →</Link></>}</p>}</div>
    </aside>
  </div>;
}
