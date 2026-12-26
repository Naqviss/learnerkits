"use client";

import { useId, useState } from "react";
import { checkNumeric, displayAnswer, relabelOptions, shuffleMcq, suggestPoints, unitOptions } from "@/lib/content/check";
import type { McqQuestion, NumericQuestion, Question, ShortQuestion } from "@/lib/content/types";
import base from "../examPrep.module.css";
import styles from "./study.module.css";
import { RichLine } from "./RichText";

export type Outcome = { score: number; max: number; fullyCorrect: boolean };

type CardProps = {
  question: Question;
  /** "Question 3" label. */
  number?: number;
  /** Hint ladder. Off inside a topic check, where nothing helps the student mid-test. */
  hints?: boolean;
  /** "Try again" after answering. Off inside a topic check, where each question is answered once. */
  retry?: boolean;
  /** Shown above the question, for example the concept it belongs to. */
  context?: string;
  onDone: (outcome: Outcome) => void;
};

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
const difficultyLabel = ["", "Foundation", "Standard", "Stretch"] as const;

/** One question. Marks itself where it can (multiple choice, numbers) and walks the student through self-marking for written answers. */
export function QuestionCard(props: CardProps) {
  // Trying again remounts the inner card: a fresh option order and an empty answer.
  const [round, setRound] = useState(0);
  return <Frame key={round} {...props} onRetry={() => setRound((value) => value + 1)} />;
}

function Frame({ question, number, hints = true, retry = true, context, onDone, onRetry }: CardProps & { onRetry: () => void }) {
  const [finished, setFinished] = useState<Outcome | null>(null);
  const [shown, setShown] = useState(0);
  // Options are shuffled here so the hints and the explanation can say "option C" for what the author called "the first option".
  const [shuffled] = useState(() => question.type === "mcq" ? shuffleMcq(question) : null);
  const words = (text: string) => shuffled ? relabelOptions(text, shuffled.order) : text;
  const heading = useId();
  const done = (outcome: Outcome) => { setFinished(outcome); onDone(outcome); };
  const available = hints ? question.hints ?? [] : [];
  return <article className={styles.card} aria-labelledby={heading} data-question={question.id} data-state={finished ? (finished.fullyCorrect ? "right" : finished.score > 0 ? "partial" : "wrong") : "open"}>
    <header className={styles.cardHead}>
      <span className={styles.qNumber}>{number ? `Question ${number}` : "Question"}{context && <small> · {context}</small>}</span>
      <span className={styles.chips}>
        {question.command && <span className={styles.chip}>{question.command}</span>}
        {question.tier === "supplement" && <span className={styles.chip}>Supplement</span>}
        <span className={styles.chip}>{difficultyLabel[question.difficulty]}</span>
        <span className={cx(styles.chip, styles.marks)}>{question.marks} {question.marks === 1 ? "mark" : "marks"}</span>
      </span>
    </header>
    <p id={heading} className={styles.qText}><RichLine text={question.q} /></p>
    {question.type === "mcq" && shuffled && <Mcq question={question} shuffled={shuffled} explain={words(question.why)} done={done} />}
    {question.type === "numeric" && <Numeric question={question} done={done} />}
    {question.type === "short" && <Short question={question} done={done} />}
    {!finished && available.length > 0 && <div className={styles.hints}>
      {available.slice(0, shown).map((hint, index) => <p key={index} className={styles.hint}><b>Hint {index + 1}:</b> <RichLine text={words(hint)} /></p>)}
      {shown < available.length && <button type="button" className={styles.linkButton} onClick={() => setShown(shown + 1)}>{shown === 0 ? "Show a hint" : "Show another hint"} ({available.length - shown} left)</button>}
    </div>}
    {finished && <footer className={styles.cardFoot}>
      <span>{finished.fullyCorrect ? "Full marks. This question is now counted as solved." : finished.score > 0 ? `You scored ${finished.score} of ${finished.max}. Read the explanation${retry ? ", then try again." : "."}` : `No marks this time. Read the explanation${retry ? ", then try again." : "."}`}</span>
      {retry && <button type="button" className="button" onClick={onRetry}>Try again</button>}
    </footer>}
  </article>;
}

function Explanation({ right, children }: { right: boolean; children: React.ReactNode }) {
  return <div className={cx(base.result, right ? base.right : base.wrong)} role="status">{children}</div>;
}

function Mcq({ question, shuffled: order, explain, done }: { question: McqQuestion; shuffled: ReturnType<typeof shuffleMcq>; explain: string; done: (outcome: Outcome) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = chosen === order.answer;
  const check = () => { if (chosen === null) return; setChecked(true); done({ score: right ? question.marks : 0, max: question.marks, fullyCorrect: right }); };
  return <>
    <div className={styles.choices} role="group" aria-label="Answer options">
      {order.options.map((text, index) => <button key={index} type="button" disabled={checked} aria-pressed={chosen === index}
        className={cx(base.option, checked && index === order.answer && base.correct, checked && chosen === index && index !== order.answer && base.incorrect)} onClick={() => setChosen(index)}>
        <span className={styles.letter} aria-hidden="true">{"ABCD"[index]}</span><span><RichLine text={text} /></span>
      </button>)}
    </div>
    {!checked && <button type="button" className="button primary" disabled={chosen === null} onClick={check}>Check answer</button>}
    {checked && <Explanation right={right}><b>{right ? "Correct" : `Not quite. The answer is ${"ABCD"[order.answer]}.`}</b><RichLine text={explain} /></Explanation>}
  </>;
}

function Numeric({ question, done }: { question: NumericQuestion; done: (outcome: Outcome) => void }) {
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [result, setResult] = useState<ReturnType<typeof checkNumeric> | null>(null);
  const needsUnit = Boolean(question.unit || question.units?.length);
  const idValue = useId(), idUnit = useId();
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return;
    const outcome = checkNumeric(question, value, unit);
    setResult(outcome);
    done({ score: outcome.score, max: question.marks, fullyCorrect: outcome.correct });
  };
  const answerText = `${displayAnswer(question)}${question.unit ? ` ${question.unit}` : ""}`;
  return <>
    <form className={styles.numeric} onSubmit={submit}>
      <label htmlFor={idValue} className={styles.srOnly}>Your answer</label>
      <input id={idValue} inputMode="decimal" autoComplete="off" spellCheck={false} placeholder="Type your number" value={value} disabled={Boolean(result)} onChange={(event) => setValue(event.target.value)} />
      {needsUnit && <>
        <label htmlFor={idUnit} className={styles.srOnly}>Unit</label>
        <select id={idUnit} value={unit} disabled={Boolean(result)} onChange={(event) => setUnit(event.target.value)}>
          <option value="">Choose unit</option>
          {unitOptions(question).map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </>}
      {!result && <button type="submit" className="button primary" disabled={!value.trim()}>Check answer</button>}
    </form>
    {!result && <p className={styles.tip}>Show your working on paper first. Give the unit, and use the number of significant figures the question data allows.</p>}
    {result && <Explanation right={result.correct}>
      <b>{result.correct ? "Correct" : result.valueOk ? "Right number, wrong unit" : `Not quite. The answer is ${answerText}.`}</b>
      {result.notes.map((note) => <p key={note}>{note}</p>)}
      <p className={styles.workingHead}>{result.correct ? "Working" : `Correct answer: ${answerText}. Working`}</p>
      <ol className={styles.working}>{question.working.map((line) => <li key={line}><RichLine text={line} /></li>)}</ol>
      <RichLine text={question.why} />
    </Explanation>}
  </>;
}

function Short({ question, done }: { question: ShortQuestion; done: (outcome: Outcome) => void }) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"write" | "mark" | "done">("write");
  const [ticks, setTicks] = useState<boolean[]>([]);
  const idText = useId();
  const reveal = () => { setTicks(suggestPoints(question, text)); setPhase("mark"); };
  const earned = ticks.filter(Boolean).length;
  const save = () => { setPhase("done"); done({ score: earned, max: question.marks, fullyCorrect: earned === question.points.length }); };
  return <>
    <label htmlFor={idText} className={styles.srOnly}>Your written answer</label>
    <textarea id={idText} className={styles.written} rows={4} placeholder="Write your answer as you would in the exam." value={text} disabled={phase !== "write"} onChange={(event) => setText(event.target.value)} />
    {phase === "write" && <button type="button" className="button primary" disabled={!text.trim()} onClick={reveal}>Compare with the mark scheme</button>}
    {phase !== "write" && <div className={styles.scheme}>
      <p className={styles.schemeHead}>Mark scheme: tick each point you made{phase === "mark" && ". We ticked the ones where we spotted a key word in your answer. Check every tick yourself."}</p>
      <ul className={styles.points}>{question.points.map((point, index) => <li key={index}>
        <label><input type="checkbox" checked={ticks[index] ?? false} disabled={phase === "done"} onChange={(event) => setTicks(ticks.map((value, i) => i === index ? event.target.checked : value))} /><span><RichLine text={point.text} /></span></label>
      </li>)}</ul>
      <div className={styles.model}><b>A full-mark answer</b><RichLine text={question.model} /></div>
      {phase === "mark" && <button type="button" className="button primary" onClick={save}>Save my mark ({earned} of {question.marks})</button>}
      {phase === "done" && <Explanation right={earned === question.points.length}><b>You gave yourself {earned} of {question.marks}.</b><RichLine text={question.why} /></Explanation>}
    </div>}
  </>;
}

