"use client";
import Link from "next/link";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { leavesOf, unitsOf } from "@/lib/content/syllabus";
import { studyHref } from "@/lib/exam-prep/study";
import { colourLabel, countEntries, exportFileName, exportNotes, filterGroups, groupNotes, highlightColours, type ExportFormat, type NoteEntry, type NoteFilter, type NoteGroup } from "@/lib/study/notes";
import { dayKey } from "@/lib/study/dates";
import type { StudyContext } from "@/lib/study/context";
import base from "../../examPrep.module.css";
import { FeatureGate } from "../FeatureGate";
import { ColourTag, NoteEditor, RemoveButton } from "./parts";
import { downloadText, printOnly } from "./print";
import { useNotes } from "./useNotes";
import styles from "./tools.module.css";

type Colour = NoteFilter["colour"];

/**
 * Every note and highlight the student made in this course, grouped by unit and subtopic, with search, a colour filter, edit and delete,
 * links back to the lesson, and export as Markdown or plain text or a print-friendly page. Mount it at ?view=notes with the study context.
 */
export function NotesView({ ctx }: { ctx: StudyContext }) {
  return <FeatureGate ctx={ctx} feature="notes" pitch="Highlight your lessons, write notes and export them for revision.">
    <NotesScreen ctx={ctx} />
  </FeatureGate>;
}

const hrefFor = (ctx: StudyContext, slug: string, entry?: NoteEntry) => {
  const pack = ctx.syllabus.id.startsWith("package-") ? ctx.syllabus.id.slice("package-".length) : null;
  const path = pack ? studyHref({ package: pack, topic: slug }) : studyHref({ ...ctx.course, topic: slug });
  return entry ? `${path}#${entry.kind === "highlight" && !entry.moved ? "hl" : "note"}-${entry.id}` : path;
};

function NotesScreen({ ctx }: { ctx: StudyContext }) {
  const notes = useNotes(ctx.userId);
  const units = useMemo(() => unitsOf(ctx.syllabus), [ctx.syllabus]);
  const groups = useMemo(() => groupNotes(notes.entries, units, ctx.syllabus.id), [notes.entries, units, ctx.syllabus.id]);
  const [query, setQuery] = useState(""), [colour, setColour] = useState<Colour>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [message, setMessage] = useState("");
  const sheet = useRef<HTMLDivElement>(null);
  const filter: NoteFilter = { query, colour };
  const shown = useMemo(() => filterGroups(groups, filter), [groups, query, colour]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = countEntries(groups), count = countEntries(shown);
  const movedCount = countEntries(filterGroups(groups, { query: "", colour: "moved" }));
  const title = [ctx.syllabus.title, ctx.syllabus.code].filter(Boolean).join(" ");
  const first = leavesOf(ctx.syllabus)[0];
  const pack = ctx.syllabus.id.startsWith("package-") ? ctx.syllabus.id.slice("package-".length) : null;
  const back = pack ? studyHref({ package: pack }) : studyHref(ctx.course);

  useEffect(() => {
    if (!printing || !sheet.current) return;
    printOnly(sheet.current, () => setPrinting(false));
  }, [printing]);

  const save = (format: ExportFormat) => {
    const now = Date.now();
    downloadText(exportFileName(ctx.syllabus.id, now, format), exportNotes(shown, { title, exportedAt: now }, format), format === "markdown" ? "text/markdown" : "text/plain");
    setMessage(`Downloaded ${count} ${count === 1 ? "item" : "items"} as ${format === "markdown" ? "Markdown" : "plain text"}.`);
  };
  const clear = () => { setQuery(""); setColour("all"); };

  const colourOptions: { id: Colour; label: string }[] = [{ id: "all", label: "All" }, ...highlightColours.map((item) => ({ id: item.id as Colour, label: item.label })), { id: "plain", label: "Plain notes" }, ...(movedCount ? [{ id: "moved" as Colour, label: `Moved (${movedCount})` }] : [])];

  return <div className={styles.notesView}>
    <div className={styles.screenOnly}>
      <header className={base.hero}>
        <span className="eyebrow">Notes and highlights</span>
        <h2>{title}</h2>
        <p>Everything you highlighted or wrote in your lessons for this course. It is kept in this browser, for you only, and nothing is sent anywhere.</p>
      </header>

      {total === 0
        ? <div className={styles.empty}>
          <strong>You have no notes or highlights in this course yet.</strong>
          <p>Open a lesson, select a sentence and choose a colour, or use Add a note at the end of the lesson. They will appear here, grouped by topic.</p>
          {first && <Link className="button primary" prefetch={false} href={hrefFor(ctx, first.slug)}>Open the first lesson →</Link>}
        </div>
        : <>
          <div className={styles.controls}>
            <label className={styles.search}><span className={styles.srOnly}>Search your notes</span><input type="search" placeholder="Search your notes and highlights" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <div className={styles.filters} role="group" aria-label="Show">
              {colourOptions.map((option) => <button key={option.id} type="button" aria-pressed={colour === option.id} data-colour={option.id} onClick={() => setColour(option.id)}>{option.label}</button>)}
            </div>
          </div>
          <div className={styles.exportBar}>
            <p role="status" aria-live="polite">{count === total ? `${total} ${total === 1 ? "item" : "items"}.` : `Showing ${count} of ${total} items.`} {message}</p>
            <div className={styles.row}>
              <button type="button" className="button" disabled={count === 0} onClick={() => save("markdown")}>Download as Markdown</button>
              <button type="button" className="button" disabled={count === 0} onClick={() => save("text")}>Download as text</button>
              <button type="button" className="button" disabled={count === 0} onClick={() => { setMessage(""); setPrinting(true); }}>Print</button>
            </div>
            <small>Exports and printing include what is shown below: your notes and the passages you highlighted, nothing else from the lessons.</small>
          </div>

          {count === 0 && <div className={styles.empty}><strong>Nothing matches.</strong><p>Try fewer words, or show all colours.</p><button type="button" className="button" onClick={clear}>Clear search and filter</button></div>}
          {shown.map((group) => <section key={group.unit.slug} className={styles.group} aria-labelledby={`notes-unit-${group.unit.slug}`}>
            <h3 id={`notes-unit-${group.unit.slug}`}>{group.unit.ref ? `${group.unit.ref}. ` : ""}{group.unit.title}</h3>
            {group.leaves.map(({ leaf, entries }) => <div key={leaf.slug} className={styles.leaf}>
              <div className={styles.leafHead}>
                <h4>{leaf.ref ? `${leaf.ref} ` : ""}{leaf.title}</h4>
                <Link className="textLink" prefetch={false} href={hrefFor(ctx, leaf.slug)}>Open lesson →</Link>
              </div>
              <ul className={styles.entries}>
                {entries.map((entry) => <li key={entry.id} className={styles.entry}>
                  <div className={styles.entryTop}>
                    <ColourTag colour={entry.colour} />
                    <span className={styles.when}>{entry.kind === "highlight" ? "Highlight" : "Note"} · {dayKey(entry.createdAt)}</span>
                    {entry.moved && <span className={styles.moved}>Moved</span>}
                  </div>
                  {entry.quote && <blockquote className={styles.quote} data-colour={entry.colour ?? "none"}>{entry.quote}</blockquote>}
                  {entry.moved && <p className={styles.hint}>This passage has changed or moved in the lesson, so it is no longer marked there. Your note is kept.</p>}
                  {editing === entry.id
                    ? <NoteEditor key={entry.id} withColour={entry.kind === "highlight"} initialColour={entry.colour} initialText={entry.text} saveLabel="Save changes" autoFocus
                      onSave={(text, next) => { if (entry.kind === "note" && !text) return; notes.edit(entry.id, { text, ...(entry.kind === "highlight" && next ? { colour: next } : {}) }); setEditing(null); }} onCancel={() => setEditing(null)} />
                    : <>
                      {entry.text && <p className={styles.noteText}>{entry.text}</p>}
                      <div className={styles.row}>
                        <Link className={styles.linkButton} prefetch={false} href={hrefFor(ctx, leaf.slug, entry)}>{entry.kind === "highlight" && !entry.moved ? "Show in lesson" : "Open lesson"}<span className={styles.srOnly}> for this {entry.kind}</span></Link>
                        <button type="button" className={styles.linkButton} onClick={() => setEditing(entry.id)}>Edit<span className={styles.srOnly}> this {entry.kind}</span></button>
                        <RemoveButton label={`this ${entry.kind}`} onConfirm={() => { notes.remove(entry.id); setMessage("Deleted."); }} />
                      </div>
                    </>}
                </li>)}
              </ul>
            </div>)}
          </section>)}
        </>}
    </div>

    {printing && <PrintSheet ref={sheet} groups={shown} title={title} />}
  </div>;
}


/** The print-friendly page: plain black text on white, every colour named in words. Shown to the printer only. */
const PrintSheet = forwardRef<HTMLDivElement, { groups: NoteGroup[]; title: string }>(function PrintSheet({ groups, title }, ref) {
  return <div ref={ref} className={styles.printSheet}>
    <h1>My notes: {title}</h1>
    <p>Printed from LearnerKits on {dayKey(Date.now())}. Highlighted passages are short quotes from the lessons; everything else is my own writing.</p>
    {groups.map((group) => <section key={group.unit.slug}>
      <h2>{group.unit.ref ? `${group.unit.ref}. ` : ""}{group.unit.title}</h2>
      {group.leaves.map(({ leaf, entries }) => <div key={leaf.slug}>
        <h3>{leaf.ref ? `${leaf.ref} ` : ""}{leaf.title}</h3>
        <ul>{entries.map((entry) => <li key={entry.id}>
          <strong>{colourLabel(entry.colour)}</strong> ({entry.kind === "highlight" ? "highlight" : "note"}, {dayKey(entry.createdAt)}){entry.moved ? " (this passage has since changed in the lesson)" : ""}
          {entry.quote && <blockquote>{entry.quote}</blockquote>}
          {entry.text && <p>{entry.text}</p>}
        </li>)}</ul>
      </div>)}
    </section>)}
  </div>;
});
