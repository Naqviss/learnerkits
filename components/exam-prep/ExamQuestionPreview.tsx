"use client";

import Link from "next/link";
import { useState } from "react";
import { StudySignIn } from "./StudySignIn";
import styles from "./examQuestion.module.css";

const questions = [
  {
    topic: "Average speed",
    prompt: "A cyclist rides 6 km uphill at 12 km/h and returns along the same route at 36 km/h. What is the average speed for the whole ride?",
    options: ["18 km/h", "24 km/h", "30 km/h"],
    correct: 0,
    reason: "The climb takes 30 minutes and the return takes 10. The cyclist covers 12 km in ⅔ of an hour, giving 18 km/h. The slower climb accounts for most of the riding time.",
  },
  {
    topic: "Braking distance",
    prompt: "At 10 m/s a car travels 5 m before the driver reacts, then 10 m while braking. At 20 m/s, with the same reaction time and constant braking deceleration, what is its total stopping distance?",
    options: ["30 m", "40 m", "50 m"],
    correct: 2,
    reason: "Doubling speed doubles the reaction distance to 10 m. Braking distance is proportional to speed squared at fixed deceleration, so it grows from 10 m to 40 m. The total is 50 m.",
  },
  {
    topic: "Relative motion",
    prompt: "A runner passes a stationary cyclist at 6 m/s. At that instant the cyclist starts accelerating at 2 m/s². If the runner keeps the same speed, how far does the cyclist travel before catching up?",
    options: ["9 m", "36 m", "18 m"],
    correct: 1,
    reason: "After t seconds the runner has travelled 6t metres and the cyclist ½ × 2 × t² = t² metres. Their distances match again at 6 seconds, when both have travelled 36 m. At 3 seconds only their speeds match.",
  },
];

export function ExamQuestionPreview() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [choice, setChoice] = useState<number | null>(null);
  const current = questions[answers.length];
  const marks = answers.filter((answer, i) => answer === questions[i].correct).length;
  const passed = marks >= 2;
  const missedTopic = questions.find((q, i) => answers[i] !== q.correct)?.topic.toLowerCase();
  return <section className={styles.paper} aria-label="Physics mini mock">
    <header><span>Physics mini mock</span><span>Practice pass mark · 2/3</span></header>
    <div className={styles.track} aria-hidden="true">{questions.map((q,i) => <i key={q.topic} data-filled={i < answers.length}/>)}</div>
    {current ? <form key={current.topic} onSubmit={event => {
      event.preventDefault();
      if (choice === null) return;
      setAnswers([...answers, choice]);
      setChoice(null);
    }}>
      <small aria-live="polite">Question {answers.length + 1} of 3 · {current.topic}</small>
      <fieldset><legend>{current.prompt}</legend>{current.options.map((option,i) => <label key={option}><input type="radio" name="answer" checked={choice === i} onChange={() => setChoice(i)}/>{option}</label>)}</fieldset>
      <button disabled={choice === null}>{answers.length === 2 ? "See my result" : "Next question →"}</button>
    </form> : <div className={styles.result}>
      <div role="status"><strong className={styles.score}>{marks}/3</strong><h2>{passed ? "You passed the mini mock!" : "Don’t worry. Let’s get exam-ready together."}</h2></div>
      <div className={styles.nextStep}>
        {passed ? <>
          {marks === questions.length
            ? <p><strong>Full marks!</strong> You worked out a round-trip average, a stopping distance and a catch-up distance. Ready to try those skills against the clock?</p>
            : <p><strong>Two marks earned!</strong> Your next mark is within reach. Review <strong>{missedTopic}</strong> below, then try the question again.</p>}
          <p>Keep practising with two free lessons in every course. Choose your exam board to get started.</p>
        </> : <>
        <p>You needed 2 marks to pass this practice round. Start with <strong>{missedTopic}</strong> below. Talk through the answer in your own words, then give it another go.</p>
        <p>Want a hand with revision? We’ll walk you through a worked example in a free lesson.</p>
        </>}
        <StudySignIn label="Sign up free with Google" />
      </div>
      {questions.map((q,i) => <details key={q.topic} open={answers[i] !== q.correct}><summary>{answers[i] === q.correct ? "✓ 1/1" : "0/1"} · {q.topic}</summary><p>Your answer: {q.options[answers[i]]}. {q.reason}</p></details>)}
      <button onClick={() => {setAnswers([]); setChoice(null);}}>Try again</button> {passed && <Link href="/en/mock-exams">Try a timed mock →</Link>}
    </div>}
  </section>;
}
