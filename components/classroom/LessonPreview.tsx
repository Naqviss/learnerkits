"use client";

import { useState } from "react";
import { lessonOutline } from "@/lib/classroom/templates";
import styles from "./teacherSales.module.css";

export function LessonPreview() {
  const [duration, setDuration] = useState(45);
  const outline = lessonOutline({ duration, topic: "Newton’s second law", labNames: ["the Newton’s Laws Force Lab"] });
  return <section className={styles.preview} aria-labelledby="sample-title">
    <span className={styles.kicker}>Lesson planner preview</span>
    <h2 id="sample-title">Newton’s second law</h2>
    <label>Lesson length <select value={duration} onChange={event => setDuration(Number(event.target.value))}>
      {[30, 45, 60].map(time => <option key={time} value={time}>{time} minutes</option>)}
    </select></label>
    <div key={duration} className={styles.timeline}>{outline.split("\n").map((line, i) => {
      const [time, content] = line.split(" — ");
      const [stage, activity] = content.split(": ");
      return <details key={stage} open={i === 2}><summary><time>{time}</time>{stage}</summary><p>{activity}</p></details>;
    })}</div>
  </section>;
}
