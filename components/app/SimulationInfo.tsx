"use client";

import { useState } from "react";
import type { LibrarySimulation } from "@/lib/app/library";
import { AppSheet } from "./AppSheet";
import { AppIcon } from "./AppIcon";
import styles from "./app.module.css";

/** The (i) button in a simulation's app bar and the sheet it opens. */
export function AboutSheetTrigger({ sim }: { sim: LibrarySimulation }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={styles.iconButton} aria-label={`About ${sim.title}`} aria-haspopup="dialog" onClick={() => setOpen(true)}><AppIcon name="info" /></button>
    <AppSheet open={open} title={sim.title} onClose={() => setOpen(false)}>
      <div className={styles.info}>
        <p>{sim.outcome}</p>
        <dl>
          <div><dt>Subject</dt><dd>{sim.subjectName}</dd></div>
          <div><dt>Type</dt><dd>{sim.kind}</dd></div>
          <div><dt>Level</dt><dd>{sim.difficulty}</dd></div>
          <div><dt>Time</dt><dd>{sim.duration}</dd></div>
          <div><dt>Ideas</dt><dd>{sim.concepts.split(" · ").join(", ")}</dd></div>
        </dl>
      </div>
    </AppSheet>
  </>;
}
