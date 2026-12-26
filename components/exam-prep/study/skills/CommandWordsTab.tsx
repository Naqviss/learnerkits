"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { StudyContext } from "@/lib/study/context";
import {
  arrangeChoices, buildSession, commandWords, emptyCommandProgress, exerciseById, exercisesForWord, highlightWord, kindLabels, masteryTarget, normaliseProgress, recordExercise, suggestTicks, summarise,
  wordById, wordGroups, wordStatus, type ChoiceExercise, type CommandWordProgress, type Exercise, type SkillSubject, type WriteExercise,
} from "@/lib/study/commandWords";
import { newSeed } from "@/lib/study/skillsRandom";
import { useStudyStore } from "@/lib/study/store";
import styles from "./skills.module.css";

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
const subjectName: Record<SkillSubject, string> = { chemistry: "Chemistry", physics: "Physics" };
const mixedCount = 10;

type SessionState = { exercises: Exercise[]; seed: number; label: string; word?: string };

/**
 * The command-word trainer: what each exam command word asks for, and short exercises that drill it. Free for everyone.
 * Progress (which words were practised, which are mastered, the latest results) is kept per user in this browser.
 */
export function CommandWordsTab({ ctx }: { ctx: Pick<StudyContext, "syllabus" | "userId"> }) {
  const [stored, setStored] = useStudyStore<CommandWordProgress>(ctx.userId, "command-words", emptyCommandProgress);
  const progress = useMemo(() => normaliseProgress(stored), [stored]);
  const [subject, setSubject] = useState<SkillSubject>(ctx.syllabus.subject === "physics" ? "physics" : "chemistry");
  const [view, setView] = useState<"learn" | "practise">("learn");
  const [wordId, setWordId] = useState(commandWords[0].id);
  const [session, setSession] = useState<SessionState | null>(null);
  const summary = useMemo(() => summarise(progress), [progress]);

  const record = (id: string, ok: boolean) => setStored((previous) => recordExercise(normaliseProgress(previous), id, ok, Date.now()));
  const start = (word?: string) => {
    const seed = newSeed();
    setSession({ exercises: buildSession(progress, { subject, count: mixedCount, seed, word }), seed, word, label: word ? `Practising “${wordById(word)?.word ?? word}”` : "Mixed practice" });
    setView("practise");
  };
  const learn = (id: string) => { setWordId(id); setView("learn"); };

  return <div className={styles.panel}>
    <div className={styles.stats} aria-label="Your command-word progress">
      <div className={styles.stat}><strong>{summary.practised} of {summary.total}</strong><span>words practised</span></div>
      <div className={styles.stat}><strong>{summary.mastered} of {summary.total}</strong><span>words mastered</span></div>
      <div className={styles.stat}><strong>{summary.attempts}</strong><span>exercises marked</span></div>
      <div className={styles.stat}><strong>{summary.attempts ? `${Math.round((100 * summary.right) / summary.attempts)}%` : "None yet"}</strong><span>{summary.attempts ? "answered right" : "answered so far"}</span></div>
    </div>

    <div className={styles.spread}>
      <div className={styles.segmented} role="group" aria-label="Command words">
        <button type="button" aria-pressed={view === "learn"} onClick={() => setView("learn")}>Learn the words</button>
        <button type="button" aria-pressed={view === "practise"} onClick={() => setView("practise")}>Practise{session ? " (in progress)" : ""}</button>
      </div>
      <div className={styles.segmented} role="group" aria-label="Subject for the exercises and examples">
        {(["chemistry", "physics"] as const).map((item) => <button key={item} type="button" aria-pressed={subject === item} onClick={() => setSubject(item)}>{subjectName[item]}</button>)}
      </div>
    </div>

    <div className={styles.panel} hidden={view !== "learn"}>
      <Learn subject={subject} progress={progress} wordId={wordId} onPick={setWordId} onPractise={start} />
    </div>
    <div className={styles.panel} hidden={view !== "practise"}>
      {session
        ? <Session key={session.seed} session={session} onRecord={record} onExit={() => setSession(null)} onAgain={() => start(session.word)} onLearn={learn} />
        : <Picker subject={subject} progress={progress} onStart={start} />}
    </div>

    {progress.recent.length > 0 && <section className={styles.card} aria-labelledby="cw-recent">
      <h3 id="cw-recent">Your latest results</h3>
      <ul className={styles.recent}>
        {[...progress.recent].reverse().slice(0, 10).map((item, index) => <RecentItem key={`${item.id}-${item.at}-${index}`} id={item.id} ok={item.ok} />)}
      </ul>
    </section>}
    <p className={styles.muted}>Your progress is saved in this browser{ctx.userId ? " for your account" : ""}. Exam boards use these words in slightly different ways, so the pages describe the usual meaning. Your own mark scheme has the final say.</p>
  </div>;
}

function RecentItem({ id, ok }: { id: string; ok: boolean }) {
  const exercise = exerciseById(id), word = exercise && wordById(exercise.word);
  if (!exercise || !word) return null;
  return <li><span aria-hidden="true">{ok ? "✓" : "✗"}</span><span className={ok ? styles.verdictRight : styles.verdictWrong}>{ok ? "Right" : "Not yet"}</span><span>{word.word} · {kindLabels[exercise.kind]}</span></li>;
}

// ----- Learn -----

function Learn({ subject, progress, wordId, onPick, onPractise }: { subject: SkillSubject; progress: CommandWordProgress; wordId: string; onPick: (id: string) => void; onPractise: (id: string) => void }) {
  const word = wordById(wordId) ?? commandWords[0];
  const status = wordStatus(progress, word.id);
  const example = word.examples[subject];
  const contrast = word.contrast && wordById(word.contrast.with);
  return <>
    <section className={styles.card} aria-labelledby="cw-words">
      <h3 id="cw-words">The {commandWords.length} command words</h3>
      <p>Pick a word to see what the examiner wants from it, what earns the marks and what loses them.</p>
      <div className={styles.groups}>
        {wordGroups.map((group) => <div key={group.id} className={styles.group}>
          <h4>{group.title}</h4>
          <p>{group.blurb}</p>
          <div className={styles.chips}>
            {commandWords.filter((item) => item.group === group.id).map((item) => {
              const state = wordStatus(progress, item.id).state;
              return <button key={item.id} type="button" className={styles.wordChip} aria-pressed={item.id === word.id} onClick={() => onPick(item.id)}>
                {item.word}{state !== "new" && <span className={cx(styles.mark, state === "mastered" && styles.markDone)}>{state === "mastered" ? "✓ mastered" : "in progress"}</span>}
              </button>;
            })}
          </div>
        </div>)}
      </div>
    </section>

    <section className={cx(styles.card, styles.detail)} aria-labelledby="cw-detail">
      <div className={styles.spread}>
        <h3 id="cw-detail">{word.word}</h3>
        <span className={styles.chipLabel}>{wordGroups.find((group) => group.id === word.group)?.title}</span>
      </div>
      <p className={styles.lead}>{word.asks}</p>
      <div className={styles.twoCol}>
        <div className={cx(styles.box, styles.earn)}><h4>What earns the marks</h4><ul>{word.earns.map((line) => <li key={line}>{line}</li>)}</ul></div>
        <div className={cx(styles.box, styles.lose)}><h4>What loses them</h4><ul>{word.loses.map((line) => <li key={line}>{line}</li>)}</ul></div>
      </div>
      <p className={styles.contrast}><b>How much to write:</b> {word.length}</p>
      {word.contrast && <p className={styles.contrast}><b>Often mixed up with “{contrast ? contrast.word : word.contrast.with}”.</b> {word.contrast.note}</p>}
      <div className={styles.example}>
        <span className={styles.chipLabel}>{subjectName[subject]} example</span>
        <q>{example.question}</q>
        <p><b>Answer:</b> {example.answer}</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className="button primary" onClick={() => onPractise(word.id)}>Practise “{word.word}” ({status.total} exercises)</button>
        <span className={styles.muted} role="status">{status.tried === 0 ? "You have not tried this word yet." : `${status.rightNow} of ${status.total} exercises right last time${status.state === "mastered" ? ". Mastered." : ` (mastered at ${Math.min(masteryTarget, status.total)})`}.`}</span>
      </div>
    </section>
  </>;
}

// ----- Practise -----

function Picker({ subject, progress, onStart }: { subject: SkillSubject; progress: CommandWordProgress; onStart: (word?: string) => void }) {
  const pool = useMemo(() => commandWords.filter((word) => exercisesForWord(word.id).some((item) => item.subject === subject)).length, [subject]);
  const [word, setWord] = useState(commandWords[0].id);
  return <section className={styles.card} aria-labelledby="cw-practise">
    <h3 id="cw-practise">Practise</h3>
    <div className={styles.pickers}>
      <div className={styles.box}>
        <h4>Mixed practice</h4>
        <p className={styles.muted}>{mixedCount} {subjectName[subject]} exercises across {pool} different words. Exercises you have not tried come first, then ones you got wrong.</p>
        <button type="button" className="button primary" onClick={() => onStart()}>Start mixed practice</button>
      </div>
      <div className={styles.box}>
        <h4>One word</h4>
        <label className={styles.field}>Command word
          <select value={word} onChange={(event) => setWord(event.target.value)}>
            {commandWords.map((item) => { const status = wordStatus(progress, item.id); return <option key={item.id} value={item.id}>{item.word} ({status.rightNow} of {status.total} right)</option>; })}
          </select>
        </label>
        <p className={styles.muted}>All of its exercises, {subjectName[subject]} first.</p>
        <button type="button" className="button" onClick={() => onStart(word)}>Practise this word</button>
      </div>
    </div>
  </section>;
}

function Session({ session, onRecord, onExit, onAgain, onLearn }: { session: SessionState; onRecord: (id: string, ok: boolean) => void; onExit: () => void; onAgain: () => void; onLearn: (word: string) => void }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<(boolean | null)[]>(() => session.exercises.map(() => null));
  const [answered, setAnswered] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const total = session.exercises.length;
  const finished = index >= total;
  useEffect(() => { if (index > 0) heading.current?.focus(); }, [index]);

  if (finished) {
    const right = results.filter(Boolean).length;
    const revisit = [...new Set(session.exercises.filter((_, i) => results[i] === false).map((exercise) => exercise.word))];
    return <section className={styles.card} aria-labelledby="cw-done">
      <h3 id="cw-done" ref={heading} tabIndex={-1}>{session.label}: finished</h3>
      <p className={styles.scoreline}>{right} of {total} right</p>
      <ul className={styles.summaryList}>
        {session.exercises.map((exercise, i) => <li key={exercise.id}><span aria-hidden="true">{results[i] ? "✓" : "✗"}</span><span className={results[i] ? styles.verdictRight : styles.verdictWrong}>{results[i] ? "Right" : "Not yet"}</span><span>{wordById(exercise.word)?.word} · {kindLabels[exercise.kind]}</span></li>)}
      </ul>
      {revisit.length > 0 && <p className={styles.muted}>Words to look at again: {revisit.map((id, i) => <span key={id}>{i > 0 && ", "}<button type="button" className={styles.linkButton} onClick={() => { onExit(); onLearn(id); }}>{wordById(id)?.word}</button></span>)}.</p>}
      <div className={styles.actions}>
        <button type="button" className="button primary" onClick={onAgain}>Another set</button>
        <button type="button" className="button" onClick={onExit}>Back to the choices</button>
      </div>
    </section>;
  }

  const exercise = session.exercises[index];
  const done = (ok: boolean) => { onRecord(exercise.id, ok); setResults((previous) => previous.map((value, i) => i === index ? ok : value)); setAnswered(true); };
  return <section className={styles.card} aria-labelledby="cw-step">
    <div className={styles.sessionHead}>
      <h3 id="cw-step" ref={heading} tabIndex={-1}>{session.label}: exercise {index + 1} of {total}</h3>
      <button type="button" className={styles.linkButton} onClick={onExit}>Stop here</button>
    </div>
    <div className={styles.meter} role="progressbar" aria-label="Exercises finished" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}><span style={{ width: `${(100 * index) / total}%` }} /></div>
    <ExerciseCard key={`${session.seed}-${index}`} exercise={exercise} seed={session.seed + index} onDone={done} />
    {answered && <div className={styles.actions}><button type="button" className="button primary" autoFocus onClick={() => { setAnswered(false); setIndex(index + 1); }}>{index + 1 === total ? "See how you did" : "Next exercise"}</button></div>}
  </section>;
}

function ExerciseCard({ exercise, seed, onDone }: { exercise: Exercise; seed: number; onDone: (ok: boolean) => void }) {
  const word = wordById(exercise.word);
  return <div className={styles.exercise}>
    <div className={styles.row}>
      <span className={cx(styles.chipLabel, styles.chipStrong)}>{word?.word}</span>
      <span className={styles.chipLabel}>{kindLabels[exercise.kind]}</span>
      <span className={styles.chipLabel}>{subjectName[exercise.subject]}</span>
    </div>
    {exercise.kind === "write" ? <WriteCard exercise={exercise} onDone={onDone} /> : <ChoiceCard exercise={exercise} seed={seed} onDone={onDone} />}
  </div>;
}

function Question({ text, word }: { text: string; word: string }) {
  const { before, hit, after } = highlightWord(text, word);
  return <p className={styles.qText}>{before}{hit && <strong>{hit}</strong>}{after}</p>;
}

const prompts = {
  pick: "Which answer fits the command word in the question?",
  missing: "A student wrote the answer below. What is missing from it?",
  match: "The command word has been blanked out. Which word was it?",
} as const;

function ChoiceCard({ exercise, seed, onDone }: { exercise: ChoiceExercise; seed: number; onDone: (ok: boolean) => void }) {
  const arranged = useMemo(() => arrangeChoices(exercise, seed), [exercise, seed]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const word = wordById(exercise.word);
  const right = chosen === arranged.answer;
  const check = () => { if (chosen === null) return; setChecked(true); onDone(chosen === arranged.answer); };
  return <>
    <Question text={exercise.question} word={word?.word ?? ""} />
    {exercise.kind === "missing" && <blockquote className={styles.quote}><b>The student wrote</b>{exercise.given}</blockquote>}
    {exercise.kind === "match" && <blockquote className={styles.quote}><b>A model answer</b>{exercise.model}</blockquote>}
    <p className={styles.muted}>{prompts[exercise.kind]}</p>
    <div className={styles.options} role="group" aria-label="Answer options">
      {arranged.options.map((text, index) => {
        const isKey = index === arranged.answer, isMine = chosen === index;
        return <button key={`${text}-${index}`} type="button" aria-pressed={isMine} disabled={checked}
          className={cx(styles.option, checked && isKey && styles.correct, checked && isMine && !isKey && styles.incorrect)} onClick={() => setChosen(index)}>
          <span className={styles.letter} aria-hidden="true">{"ABCD"[index]}</span>
          <span>
            {text}
            {checked && isKey && <span className={cx(styles.verdict, styles.verdictRight)}>✓ The best answer</span>}
            {checked && isMine && !isKey && <span className={cx(styles.verdict, styles.verdictWrong)}>✗ Your answer</span>}
            {checked && exercise.kind === "pick" && <span className={styles.optionNote}>{exercise.notes[arranged.order[index]]}</span>}
          </span>
        </button>;
      })}
    </div>
    {!checked && <div className={styles.actions}><button type="button" className="button primary" disabled={chosen === null} onClick={check}>Check answer</button></div>}
    <div role="status" aria-live="polite">
      {checked && <div className={cx(styles.result, right ? styles.right : styles.wrong)}>
        <b>{right ? "Right." : `Not this time. The best answer is ${"ABCD"[arranged.answer]}.`}</b>
        {exercise.kind !== "pick" && <p>{exercise.why}</p>}
        {word && <p><b>{word.word} asks for:</b> {word.asks}</p>}
      </div>}
    </div>
  </>;
}

function WriteCard({ exercise, onDone }: { exercise: WriteExercise; onDone: (ok: boolean) => void }) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"write" | "mark" | "done">("write");
  const [ticks, setTicks] = useState<boolean[]>([]);
  const word = wordById(exercise.word);
  const earned = ticks.filter(Boolean).length;
  const reveal = () => { setTicks(suggestTicks(exercise, text)); setPhase("mark"); };
  const save = () => { setPhase("done"); onDone(earned === exercise.points.length); };
  return <>
    <Question text={exercise.question} word={word?.word ?? ""} />
    <label className={styles.srOnly} htmlFor={`cw-write-${exercise.id}`}>Your answer</label>
    <textarea id={`cw-write-${exercise.id}`} className={styles.written} rows={4} placeholder="Write your answer as you would in the exam." value={text} disabled={phase !== "write"} onChange={(event) => setText(event.target.value)} />
    {phase === "write" && <div className={styles.actions}><button type="button" className="button primary" disabled={!text.trim()} onClick={reveal}>Compare with the credited points</button></div>}
    {phase !== "write" && <>
      <fieldset className={styles.box} disabled={phase === "done"} style={{ margin: 0 }}>
        <legend className={styles.chipLabel}>Credited points</legend>
        <p className={styles.muted}>Tick each point your answer made. Some are ticked for you from key words in what you wrote. Check every tick yourself, because the same point can be made in different words.</p>
        <ul className={styles.points}>
          {exercise.points.map((point, index) => <li key={point.text}><label>
            <input type="checkbox" checked={Boolean(ticks[index])} onChange={() => setTicks((previous) => previous.map((value, i) => i === index ? !value : value))} />
            <span>{point.text}</span>
          </label></li>)}
        </ul>
      </fieldset>
      <div className={styles.model}><b>A model answer</b><p>{exercise.model}</p></div>
      {phase === "mark" && <div className={styles.actions}><button type="button" className="button primary" onClick={save}>Save my mark ({earned} of {exercise.points.length})</button></div>}
    </>}
    <div role="status" aria-live="polite">
      {phase === "done" && <div className={cx(styles.result, earned === exercise.points.length ? styles.right : styles.wrong)}>
        <b>{earned === exercise.points.length ? `Full marks: all ${earned} points.` : `${earned} of ${exercise.points.length} points. Read the model answer and the note below.`}</b>
        <p>{exercise.why}</p>
        {word && <p><b>{word.word} asks for:</b> {word.asks}</p>}
      </div>}
    </div>
  </>;
}
