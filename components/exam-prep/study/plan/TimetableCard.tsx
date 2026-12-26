"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useProgress } from "@/lib/content/progress";
import { leavesOf } from "@/lib/content/syllabus";
import { getSubject } from "@/lib/exam-prep/catalog";
import type { StudyContext } from "@/lib/study/context";
import {
  checkDraft, cleanExams, countdown, daysUntil, draftOf, emptyDraft, entryOf, examsForSubject, examStore, formatExamDate, isFinished, newExamId, pacingLine, removeExam, splitExams, upsertExam,
  type DraftField, type ExamDraft, type ExamEntry,
} from "@/lib/study/timetable";
import { useStudyStore } from "@/lib/study/store";
import base from "../../examPrep.module.css";
import { isFreeLeaf } from "../access";
import styles from "./timetable.module.css";
import { useToday } from "./useToday";

const suggestions = ["Chemistry", "Physics", "Biology", "Mathematics"];

/**
 * The student's own exam dates with a countdown to each, soonest first, past exams folded away, and a pacing line for the next exam in this
 * subject. Every date is typed in by the student and kept in this browser under their account (store name "exams"); LearnerKits never
 * supplies or checks one. Free for everyone; mount it on the Plan screen with the study context. It renders nothing for a plan without the
 * timetable feature (a no-board package), so the screen can mount it unconditionally.
 */
export function TimetableCard({ ctx }: { ctx: StudyContext }) {
  if (!ctx.can("timetable")) return null;
  return <Timetable ctx={ctx} />;
}

function Timetable({ ctx }: { ctx: StudyContext }) {
  const { syllabus, userId } = ctx;
  const subjectName = getSubject(ctx.course.subject)?.name ?? (syllabus.subject === "physics" ? "Physics" : "Chemistry");
  const now = useToday();
  const [stored, setStored] = useStudyStore<ExamEntry[]>(userId, examStore.name, examStore.initial);
  const exams = useMemo(() => cleanExams(stored), [stored]);
  const { upcoming, past, invalid } = useMemo(() => splitExams(exams, now), [exams, now]);
  const progress = useProgress(userId);

  const [draft, setDraft] = useState<ExamDraft>(() => emptyDraft(subjectName));
  const [editing, setEditing] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const ids = { form: useId(), subject: useId(), title: useId(), date: useId(), time: useId(), note: useId(), list: useId() };
  const check = checkDraft(draft, now);
  const set = (field: DraftField) => (event: React.ChangeEvent<HTMLInputElement>) => setDraft((current) => ({ ...current, [field]: event.target.value }));
  const error = (field: DraftField) => (submitted ? check.errors[field] : undefined);

  const reset = () => { setDraft(emptyDraft(subjectName)); setEditing(null); setSubmitted(false); };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!check.ok) {
      const first = (["subject", "title", "date", "time", "note"] as const).find((field) => check.errors[field]);
      if (first) formRef.current?.querySelector<HTMLInputElement>(`[data-field="${first}"]`)?.focus();
      setMessage("");
      return;
    }
    const entry = entryOf(draft, editing ?? newExamId());
    setStored((current) => upsertExam(cleanExams(current), entry));
    setMessage(`${editing ? "Saved changes to" : "Added"} “${entry.title}” on ${formatExamDate(entry.date)}.`);
    reset();
  };
  const edit = (exam: ExamEntry) => {
    setDraft(draftOf(exam)); setEditing(exam.id); setSubmitted(false); setMessage(""); setDeleting(null);
    formRef.current?.scrollIntoView({ block: "center", behavior: "auto" });
    formRef.current?.querySelector<HTMLInputElement>('[data-field="subject"]')?.focus({ preventScroll: true });
  };
  const remove = (exam: ExamEntry) => {
    setStored((current) => removeExam(cleanExams(current), exam.id));
    setDeleting(null);
    if (editing === exam.id) reset();
    setMessage(`Deleted “${exam.title}”.`);
  };

  // Pacing: the next exam in this subject, and the subtopics still to finish (every question solved, the tick on the course page).
  const next = examsForSubject(upcoming, subjectName)[0];
  const days = next ? daysUntil(next.date, now) : null;
  const leaves = useMemo(() => leavesOf(syllabus).filter((leaf) => leaf.concepts.length > 0), [syllabus]);
  const left = leaves.filter((leaf) => !isFinished(progress, leaf)).length;
  const open = ctx.can("fullCourse") ? leaves.length : leaves.filter(isFreeLeaf).length;

  const renderRow = (exam: ExamEntry) => {
    const when = countdown(exam, now);
    return <li key={exam.id} className={styles.row} data-state={when.state}>
      <div className={styles.count}>
        {when.state === "future" && <><strong>{when.days}</strong><span>{when.days === 1 ? "day to go" : "days to go"}</span>{when.days >= 7 && <small>{when.words}</small>}</>}
        {when.state === "today" && <><strong>Today</strong>{exam.time && <span>at {exam.time}</span>}</>}
        {when.state === "past" && <><strong style={{ fontSize: "1.05rem" }}>{when.label}</strong><span>done</span></>}
        {when.state === "invalid" && <><strong style={{ fontSize: "1.05rem" }}>No date</strong></>}
      </div>
      <div className={styles.meta}>
        <b>{exam.title}</b>
        <span>{exam.subject}{when.state === "invalid" ? "" : ` · ${formatExamDate(exam.date)}${exam.time ? ` at ${exam.time}` : ""}`}</span>
        {when.state === "invalid" && <span className={styles.problem}>The saved date “{exam.date || "empty"}” is not a real date. Edit this exam to fix it.</span>}
        {exam.note && <span>{exam.note}</span>}
      </div>
      <div className={styles.rowActions}>
        <button type="button" className={styles.small} onClick={() => edit(exam)} aria-label={`Edit ${exam.title}`}>Edit</button>
        <button type="button" className={`${styles.small} ${styles.danger}`} onClick={() => setDeleting(exam.id)} aria-label={`Delete ${exam.title}`} aria-expanded={deleting === exam.id}>Delete</button>
      </div>
      {deleting === exam.id && <div className={styles.confirmRow}>
        <span>Delete “{exam.title}”?</span>
        <button type="button" className={`${styles.small} ${styles.danger}`} onClick={() => remove(exam)}>Yes, delete it</button>
        <button type="button" className={styles.small} onClick={() => setDeleting(null)}>Keep it</button>
      </div>}
    </li>;
  };

  return <section className={base.panel} aria-labelledby={`${ids.form}-title`}>
    <div className={base.panelTop}><h3 id={`${ids.form}-title`}>Exam timetable</h3><span className={base.badge}>Your own dates</span></div>
    <div className={styles.stack}>
      <p className={styles.lead}>Add the exams you are sitting. These are dates you type in yourself: LearnerKits does not publish or check exam dates, so confirm yours with your school or exam centre. They are kept in this browser, under your account.</p>

      {next && days !== null && <div className={styles.pace}>
        <b>Pacing for {next.title}</b>
        <p>{pacingLine(left, days)}</p>
        <small>A subtopic counts as finished when every practice question in it is solved. This is arithmetic on your own date and progress, not a prediction.{!ctx.can("fullCourse") && ` Your plan opens ${open} of the ${leaves.length} subtopics.`}</small>
      </div>}

      {exams.length === 0 && <p className={styles.empty}>No exams added yet. Add one below and its countdown appears here.</p>}
      {upcoming.length > 0 && <ul className={styles.list} aria-label="Upcoming exams, soonest first">{upcoming.map(renderRow)}</ul>}
      {invalid.length > 0 && <ul className={styles.list} aria-label="Exams that need a valid date">{invalid.map(renderRow)}</ul>}
      {exams.length > 0 && upcoming.length === 0 && invalid.length === 0 && <p className={styles.empty}>No upcoming exams. Add the next one below.</p>}
      {past.length > 0 && <details className={styles.past}>
        <summary>Past exams ({past.length})</summary>
        <ul className={styles.list}>{past.map(renderRow)}</ul>
      </details>}

      <p className={styles.status} role="status">{message}</p>

      <form ref={formRef} className={styles.form} onSubmit={save} noValidate aria-labelledby={`${ids.form}-heading`}>
        <h4 id={`${ids.form}-heading`}>{editing ? "Edit exam" : "Add an exam"}</h4>
        <div className={styles.fields}>
          <Field id={ids.subject} label="Subject" error={error("subject")}>
            <input id={ids.subject} data-field="subject" list={`${ids.subject}-list`} value={draft.subject} onChange={set("subject")} autoComplete="off" aria-invalid={Boolean(error("subject"))} aria-describedby={error("subject") ? `${ids.subject}-err` : undefined} />
            <datalist id={`${ids.subject}-list`}>{[...new Set([subjectName, ...suggestions])].map((name) => <option key={name} value={name} />)}</datalist>
          </Field>
          <Field id={ids.title} label="Paper" error={error("title")}>
            <input id={ids.title} data-field="title" placeholder="For example Paper 2" value={draft.title} onChange={set("title")} autoComplete="off" aria-invalid={Boolean(error("title"))} aria-describedby={error("title") ? `${ids.title}-err` : undefined} />
          </Field>
          <Field id={ids.date} label="Date" error={error("date")}>
            <input id={ids.date} data-field="date" type="date" value={draft.date} onChange={set("date")} aria-invalid={Boolean(error("date"))} aria-describedby={error("date") ? `${ids.date}-err` : undefined} />
          </Field>
          <Field id={ids.time} label="Start time" optional="optional, 24-hour clock" error={error("time")}>
            <input id={ids.time} data-field="time" type="time" value={draft.time} onChange={set("time")} aria-invalid={Boolean(error("time"))} aria-describedby={error("time") ? `${ids.time}-err` : undefined} />
          </Field>
          <Field id={ids.note} label="Note" optional="optional" error={error("note")} wide>
            <input id={ids.note} data-field="note" placeholder="For example: calculator allowed, room 12" value={draft.note} onChange={set("note")} autoComplete="off" aria-invalid={Boolean(error("note"))} aria-describedby={error("note") ? `${ids.note}-err` : undefined} />
          </Field>
        </div>
        {draft.date && check.warning && <p className={styles.warn} role="status">{check.warning}</p>}
        <div className={styles.actions}>
          <button type="submit" className="button primary">{editing ? "Save changes" : "Add exam"}</button>
          {editing && <button type="button" className="button" onClick={reset}>Cancel</button>}
        </div>
      </form>
    </div>
  </section>;
}

function Field({ id, label, optional, error, wide, children }: { id: string; label: string; optional?: string; error?: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={`${styles.field} ${wide ? styles.wide : ""}`}>
    <label htmlFor={id}>{label}{optional && <span className={styles.optional}> ({optional})</span>}</label>
    {children}
    {error && <p id={`${id}-err`} className={styles.err} role="alert">{error}</p>}
  </div>;
}
