"use client";

import { useState } from "react";
import { decks, deckStats, review, studyQueue, BOX_DAYS, type Card, type Deck } from "@/lib/simulations/chemistry/practice";
import { getCardBook, localDay, markPractice, saveCardBook, useCardBook } from "@/lib/app/progress";
import styles from "./practice.module.css";

/** Flashcards with spaced repetition (Leitner boxes): known cards come back after 1, 3, 7, 14, then 30 days. */
export function Flashcards() {
  const book = useCardBook();
  const today = localDay();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [queue, setQueue] = useState<Card[]>([]);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState({ knew: 0, again: 0 });
  const [missed, setMissed] = useState<string[]>([]);

  function start(d: Deck) {
    setDeck(d); setQueue(studyQueue(d, getCardBook(), today)); setShown(false); setDone({ knew: 0, again: 0 }); setMissed([]);
  }
  function grade(knew: boolean) {
    const card = queue[0];
    if (!card) return;
    // A card missed earlier in this session stays in box 1 (back tomorrow) even if it is right on the retry.
    if (!(knew && missed.includes(card.id))) saveCardBook(review(getCardBook(), card.id, knew, today));
    if (!knew) setMissed((m) => m.includes(card.id) ? m : [...m, card.id]);
    markPractice(today);
    setDone((d) => knew ? { ...d, knew: d.knew + 1 } : { ...d, again: d.again + 1 });
    // A missed card goes to the back of today's queue, so it is seen again before the session ends.
    setQueue((q) => knew ? q.slice(1) : [...q.slice(1), card]);
    setShown(false);
  }

  if (deck) {
    const card = queue[0];
    return <section className={styles.card} aria-label={`${deck.title} flashcards`}>
      <div className={styles.spread}>
        <h2>{deck.title}</h2>
        <button type="button" className={styles.link} onClick={() => setDeck(null)}>All decks</button>
      </div>
      {card ? <>
        <p className={styles.muted} role="status">{queue.length} left today · {done.knew} known · {done.again} again</p>
        <button type="button" className={styles.flash} onClick={() => setShown(true)} aria-label={shown ? `${card.front}: ${card.back}` : `${card.front}. Tap to show the answer`}>
          <small>{shown ? "Answer" : "Question"}</small>
          <strong>{card.front}</strong>
          {shown ? <><strong className={styles.answer}>{card.back}</strong>{card.note && <p>{card.note}</p>}</> : <p>Say the answer, then tap to check</p>}
        </button>
        {shown ? <div className={styles.grade}>
          <button type="button" className={styles.danger} onClick={() => grade(false)}>Again</button>
          <button type="button" className={styles.primary} onClick={() => grade(true)}>I knew it</button>
        </div> : <button type="button" className={styles.primary} onClick={() => setShown(true)}>Show answer</button>}
      </> : <>
        <div className={styles.score}><strong>All done</strong><span>{done.knew + done.again ? `${done.knew} known, ${done.again} to practise again` : "Nothing due in this deck today."}</span></div>
        <p className={styles.muted}>Cards you know come back after {BOX_DAYS.slice(1, -1).join(", ")} and then {BOX_DAYS[5]} days. Missed cards come back tomorrow, so a few minutes a day is enough.</p>
        <button type="button" className={styles.secondary} onClick={() => setDeck(null)}>Choose another deck</button>
      </>}
    </section>;
  }

  return <section className={styles.card} aria-labelledby="decks-title">
    <h2 id="decks-title">Flashcards</h2>
    <p className={styles.muted}>Each session shows the cards due today plus up to 10 new ones. Mark honestly: missed cards come back sooner.</p>
    <ul className={styles.decks}>{decks.map((d) => {
      const s = deckStats(d, book, today), fresh = Math.min(10, s.total - s.seen);
      return <li key={d.id}>
        <span><b>{d.title}</b><small>{d.detail}</small><br /><small>{s.mastered} of {s.total} mastered · {s.due} due · {fresh} new</small></span>
        <button type="button" className={styles.primary} disabled={!s.due && !fresh} onClick={() => start(d)}>{s.due || fresh ? "Study" : "Done"}</button>
        <span className={styles.meter} aria-hidden="true"><i style={{ width: `${(s.mastered / s.total) * 100}%` }} /></span>
      </li>;
    })}</ul>
  </section>;
}
