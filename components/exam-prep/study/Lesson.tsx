"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { labs, type LabId } from "@/lib/exam-prep/catalog";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import { getStudySyllabus } from "@/lib/content/syllabus";
import type { Concept } from "@/lib/content/types";
import { useAuth } from "@/lib/auth/session";
import { findTerms, type TermHit } from "@/lib/study/glossary";
import { useLowData } from "@/lib/study/lowData";
import { colourLabel, conceptRegions, glossaryRegion, healPatches, locateAll, marksByRegion, type HighlightColour, type Located, type NoteEntry } from "@/lib/study/notes";
import base from "../examPrep.module.css";
import styles from "./study.module.css";
import { RichLine, RichText, type Annotate } from "./RichText";
import type { Tier } from "./tier";
import { GlossaryTerm } from "./tools/GlossaryTerm";
import { NotesPanel } from "./tools/NotesPanel";
import { SelectionBar } from "./tools/SelectionBar";
import { reveal } from "./tools/selection";
import { useNotes } from "./tools/useNotes";
import tools from "./tools/tools.module.css";

type Place = { syllabusId: string; leafSlug: string };

/** Which course and subtopic the student is reading. Passed in, or read from the address (…?board=&level=&subject=&topic=, or ?package=&topic=). */
function placeOf(given: Partial<Place>): Place {
  if (given.syllabusId !== undefined && given.leafSlug !== undefined) return { syllabusId: given.syllabusId, leafSlug: given.leafSlug };
  const params = new URLSearchParams(window.location.search), pack = params.get("package");
  const syllabus = pack ? undefined : getStudySyllabus(params.get("subject") ?? "", params.get("board") ?? "", params.get("level") ?? "");
  return { syllabusId: given.syllabusId ?? (pack ? `package-${pack}` : syllabus?.id ?? ""), leafSlug: given.leafSlug ?? params.get("topic") ?? "" };
}

/**
 * The teaching for one or more concepts: explanation, worked examples, mistakes, practical, key terms and the matching lab.
 * It also carries the student's study tools: glossary words that open a definition, highlights and notes, and the notes list at the end of each concept.
 * `syllabusId` and `leafSlug` say where the notes are written; when left out they are read from the address.
 */
export function Lesson({ concepts, tier, tiered, syllabusId, leafSlug }: { concepts: Concept[]; tier: Tier; tiered: boolean; syllabusId?: string; leafSlug?: string }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [lowData] = useLowData(userId);
  const notes = useNotes(userId);
  const root = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<{ id: string; rect: { top: number; left: number; bottom: number; right: number } } | null>(null);

  // What each concept's regions say, and which glossary words are in them. Both depend only on the lesson text.
  const regions = useMemo(() => concepts.map((concept) => conceptRegions(concept)), [concepts]);
  const termHits = useMemo(() => concepts.map((concept, index) => {
    const found: Record<string, TermHit[]> = {};
    for (const [region, text] of Object.entries(regions[index])) if (glossaryRegion(region)) found[region] = findTerms(text, concept.glossary);
    return found;
  }), [concepts, regions]);

  const byConcept = useMemo(() => concepts.map((concept) => notes.entries.filter((entry) => entry.conceptId === concept.id)), [concepts, notes.entries]);

  // Where each highlight sits in the lesson as it is now. A highlight that cannot be found keeps its note and is flagged as moved.
  const located = useMemo(() => {
    const all = new Map<string, Located | null>();
    concepts.forEach((_, index) => { for (const [id, spot] of locateAll(byConcept[index], regions[index])) all.set(id, spot); });
    return all;
  }, [concepts, regions, byConcept]);
  const { heal } = notes;
  useEffect(() => {
    heal(concepts.flatMap((_, index) => healPatches(byConcept[index], located, regions[index])));
  }, [concepts, regions, byConcept, located, heal]);

  // Arriving from the Notes screen: #hl-<id> or #note-<id> scrolls to that highlight or note.
  const arrived = useRef("");
  useEffect(() => {
    const hash = window.location.hash;
    if (!/^#(hl|note)-[a-z0-9]+$/.test(hash) || arrived.current === hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) { arrived.current = hash; reveal(target); }
  }, [notes.entries, located]);

  const openEditor = useCallback((id: string, element: HTMLElement) => {
    if (window.getSelection()?.isCollapsed === false) return;
    const box = element.getBoundingClientRect();
    setEditing({ id, rect: { top: box.top, left: box.left, bottom: box.bottom, right: box.right } });
  }, []);

  const add = (conceptId: string, text: string) => { const place = placeOf({ syllabusId, leafSlug }); notes.add({ conceptId, ...place, kind: "note", colour: null, quote: "", anchor: null, text }); };

  return <div ref={root} className={`${styles.lesson} ${tools.root}`} data-low-data={lowData ? "on" : undefined}>
    {concepts.length > 1 && <nav className={styles.jump} aria-label="In this subtopic">
      <strong>In this subtopic</strong>
      {concepts.map((concept) => <a key={concept.id} href={`#concept-${concept.id}`}>{concept.title}</a>)}
    </nav>}
    {concepts.map((concept, index) => <ConceptLesson key={concept.id} concept={concept} tier={tier} tiered={tiered} lowData={lowData}
      entries={byConcept[index]} located={located} termHits={termHits[index]} regions={regions[index]}
      onOpenEditor={openEditor} onAddNote={(text) => add(concept.id, text)} onEdit={notes.edit} onRemove={notes.remove} />)}
    <SelectionBar rootRef={root} entries={notes.entries} editing={editing} onCloseEdit={() => setEditing(null)}
      onCreate={(input) => { const place = placeOf({ syllabusId, leafSlug }); notes.add({ conceptId: input.conceptId, ...place, kind: "highlight", colour: input.colour, quote: input.quote, anchor: input.anchor, text: input.text }); }}
      onEdit={notes.edit} onRemove={notes.remove} />
  </div>;
}

function ConceptLesson({ concept, tier, tiered, lowData, entries, located, termHits, regions, onOpenEditor, onAddNote, onEdit, onRemove }: {
  concept: Concept; tier: Tier; tiered: boolean; lowData: boolean;
  entries: NoteEntry[]; located: ReadonlyMap<string, Located | null>; termHits: Record<string, TermHit[]>; regions: Record<string, string>;
  onOpenEditor: (id: string, element: HTMLElement) => void; onAddNote: (text: string) => void;
  onEdit: Parameters<typeof NotesPanel>[0]["onEdit"]; onRemove: (id: string) => void;
}) {
  const lab = conceptMeta[concept.id as ConceptId]?.lab as LabId | null | undefined;
  const shown = concept.sections.map((section, index) => ({ section, index })).filter(({ section }) => !tiered || tier === "supplement" || section.tier !== "supplement");

  const marks = useMemo(() => marksByRegion(entries, located), [entries, located]);
  const colourOf = useMemo(() => new Map<string, HighlightColour>(entries.map((entry) => [entry.id, entry.colour ?? "yellow"])), [entries]);
  /** What to draw in one region: the student's highlights and the glossary words. Undefined when there is nothing, so the text renders as it always did. */
  const annotate = (region: string): Annotate | undefined => {
    const regionMarks = marks[region] ?? [], hits = termHits[region] ?? [];
    if (!regionMarks.length && !hits.length) return undefined;
    return {
      marks: regionMarks, terms: hits,
      renderMark: (ids, children, edge, key) => {
        const colour = colourOf.get(ids[0]) ?? "yellow", label = colourLabel(colour);
        return <mark key={key} className={tools.hl} data-colour={colour} data-hl={ids[0]} data-hl-all={ids.join(" ")} id={edge.first ? `hl-${ids[0]}` : undefined} onClick={(event) => { if (!(event.target as Element).closest("button")) onOpenEditor(ids[0], event.currentTarget); }}>
          {edge.first && <span className={tools.srOnly} data-skip="true">{label} highlight: </span>}{children}{edge.last && <span className={tools.srOnly} data-skip="true"> (end of highlight)</span>}
        </mark>;
      },
      renderTerm: (entry, children, key) => <GlossaryTerm key={key} entry={concept.glossary[entry]}>{children}</GlossaryTerm>,
    };
  };

  return <section className={base.panel} id={`concept-${concept.id}`} aria-labelledby={`h-${concept.id}`} data-concept={concept.id}>
    <div className={base.panelTop}><h3 id={`h-${concept.id}`}>{concept.title}</h3><span className={base.badge}>{concept.level === "igcse" ? "GCSE / IGCSE depth" : concept.level === "as" ? "AS Level depth" : "A Level depth"}</span></div>
    <p className={styles.summary} data-region="summary"><RichLine text={concept.summary} annotate={annotate("summary")} /></p>
    {shown.map(({ section, index }) => <div key={section.heading} className={styles.block}>
      <h4>{section.heading}{section.tier === "supplement" && <span className={styles.tag}>Supplement</span>}</h4>
      <RichText text={section.body} className={styles.prose} region={`section:${index}`} annotate={annotate(`section:${index}`)} />
    </div>)}

    {concept.worked?.map((example, index) => <div key={example.title} className={styles.worked}>
      <b>Worked example: {example.title}</b>
      <p data-region={`worked:${index}:problem`}><RichLine text={example.problem} annotate={annotate(`worked:${index}:problem`)} /></p>
      <ol>{example.steps.map((step, at) => <li key={step} data-region={`worked:${index}:step:${at}`}><RichLine text={step} annotate={annotate(`worked:${index}:step:${at}`)} /></li>)}</ol>
      <p className={styles.final}>Answer: <span data-region={`worked:${index}:answer`}><RichLine text={example.answer} annotate={annotate(`worked:${index}:answer`)} /></span></p>
    </div>)}

    <div className={base.mistake}>
      <strong>Mistakes that cost marks</strong>
      <ul className={styles.plain}>{concept.mistakes.map((mistake, index) => <li key={mistake} data-region={`mistake:${index}`}><RichLine text={mistake} annotate={annotate(`mistake:${index}`)} /></li>)}</ul>
    </div>

    {concept.practical && <div className={styles.practical}>
      <b>Practical: {concept.practical.title}</b>
      <ol>{concept.practical.steps.map((step) => <li key={step.do}><RichLine text={step.do} /><small>Why: <RichLine text={step.why} /></small></li>)}</ol>
    </div>}

    <details className={styles.terms}>
      <summary>Key terms with mark-scheme wording ({concept.glossary.length})</summary>
      <dl>{concept.glossary.map((entry) => <div key={entry.term}><dt>{entry.term}</dt><dd><RichLine text={entry.definition} /><small>In the exam: <RichLine text={entry.markScheme} /></small></dd></div>)}</dl>
    </details>

    {lab && labs[lab] && (lowData
      ? <p className={tools.labLine} data-low-data-lab="true">Lab: <Link className="textLink" prefetch={false} href={`/en/simulations/${labs[lab].slug}`}>Open {labs[lab].name} →</Link></p>
      : <div className={base.labCard}>
        <div className={base.status}>● FREE LEARNERKITS LAB</div>
        <h4>{labs[lab].name}</h4>
        <p>Try it yourself: change the conditions, predict what happens, then check the result.</p>
        <Link className="textLink" href={`/en/simulations/${labs[lab].slug}`}>Open {labs[lab].name} →</Link>
      </div>)}

    <NotesPanel conceptId={concept.id} title={concept.title} entries={entries} located={located} onAdd={onAddNote} onEdit={onEdit} onRemove={onRemove}
      onShow={(id) => reveal(document.getElementById(`hl-${id}`))} />
  </section>;
}
