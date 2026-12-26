"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { courseTitle, getBoard, getLevel, getSubject } from "@/lib/exam-prep/catalog";
import type { StudyContext } from "@/lib/study/context";
import base from "../../examPrep.module.css";
import { Trail } from "../../Trail";
import { FeatureGate } from "../FeatureGate";
import { CommandWordsTab } from "./CommandWordsTab";
import { GraphSkillsTab } from "./GraphSkillsTab";
import styles from "./skills.module.css";

/** The two tabs of the skills screen. The ids match the `tab` address parameter (?view=skills&tab=graphs). */
export type SkillsTab = "command-words" | "graphs";
const tabs: { id: SkillsTab; label: string }[] = [
  { id: "command-words", label: "Command words" },
  { id: "graphs", label: "Graph skills" },
];

/**
 * The skills screen (?view=skills). Mount it as the body of the skills view with the study context; it draws its own breadcrumbs and
 * heading. Command words are free for everyone. Graph skills sit inside the graphSkills gate, so a student without a subject pass
 * sees what the tool is instead. Pass `tab` and `onTabChange` to keep the open tab in the address; without them it keeps its own.
 */
export function SkillsView({ ctx, tab, onTabChange }: { ctx: StudyContext; tab?: SkillsTab; onTabChange?: (tab: SkillsTab) => void }) {
  const [own, setOwn] = useState<SkillsTab>("command-words");
  const current = tab ?? own;
  const select = (next: SkillsTab) => { setOwn(next); onTabChange?.(next); };
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const board = getBoard(ctx.course.board), level = getLevel(ctx.course.board, ctx.course.level), subject = getSubject(ctx.course.subject);
  const graphsIncluded = ctx.can("graphSkills");

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((item) => item.id === current);
    const to = event.key === "ArrowRight" || event.key === "ArrowDown" ? (at + 1) % tabs.length
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (at - 1 + tabs.length) % tabs.length
      : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    select(tabs[to].id);
    buttons.current[to]?.focus();
  };

  return <>
    <Trail items={[
      ...(board ? [{ name: board.name, target: { board: board.id } }] : []),
      ...(board && level ? [{ name: level.name, target: { board: board.id, level: level.id } }] : []),
      ...(subject ? [{ name: subject.name, target: ctx.course }] : []),
      { name: "Skills" },
    ]} />
    <header className={base.hero}>
      <span className="eyebrow">Skills · {courseTitle(ctx.course)}</span>
      <h2>Practise the skills that win marks.</h2>
      <p>Learn what each exam command word asks for and drill it with short exercises, then practise reading values, gradients and areas off graphs. The exercises are written by LearnerKits for practice. They are not past-paper questions.</p>
    </header>
    <div className={styles.view}>
      <div className={styles.tabs} role="tablist" aria-label="Skills tools" onKeyDown={onKeyDown}>
        {tabs.map((item, index) => <button key={item.id} type="button" role="tab" id={`${uid}-tab-${item.id}`} aria-selected={current === item.id} aria-controls={`${uid}-panel-${item.id}`}
          tabIndex={current === item.id ? 0 : -1} className={styles.tab} ref={(element) => { buttons.current[index] = element; }} onClick={() => select(item.id)}>
          {item.label}{item.id === "graphs" && !graphsIncluded && <small>Subject pass</small>}
        </button>)}
      </div>
      <div role="tabpanel" id={`${uid}-panel-command-words`} aria-labelledby={`${uid}-tab-command-words`} hidden={current !== "command-words"} className={styles.panel}>
        <CommandWordsTab ctx={ctx} />
      </div>
      <div role="tabpanel" id={`${uid}-panel-graphs`} aria-labelledby={`${uid}-tab-graphs`} hidden={current !== "graphs"} className={styles.panel}>
        <FeatureGate ctx={ctx} feature="graphSkills" pitch="Practise reading values, gradients and areas off graphs drawn from freshly generated data: speed–time, force–extension and half-life in Physics, rate and titration curves in Chemistry. Type your answer with its unit, get it marked against the data and see the working. Retry the same set or ask for a new one.">
          <GraphSkillsTab ctx={ctx} />
        </FeatureGate>
      </div>
    </div>
  </>;
}
