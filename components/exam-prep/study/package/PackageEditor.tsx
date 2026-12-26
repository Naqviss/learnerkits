"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { packageGoalMax, packageNameMax, withDetails } from "@/lib/study/packageStudy";
import { removePackage, savePackage, type StudyPackage } from "@/lib/study/packages";
import styles from "./package.module.css";

type Props = {
  pack: StudyPackage;
  userId: string | null;
  /** Where the student adds more topics (the package builder). Left out until there is one. */
  addTopicsHref?: string;
  /** Called after the student confirms deleting the package; the package is already gone from the saved list. */
  onDelete: () => void;
};

/** Rename the package, change its goal, add topics, or delete it (with a confirm step). Reordering and removing topics is in the topic list. */
export function PackageEditor({ pack, userId, addTopicsHref, onDelete }: Props) {
  const [name, setName] = useState(pack.name);
  const [goal, setGoal] = useState(pack.goal ?? "");
  const [errors, setErrors] = useState<{ name?: string; goal?: string; save?: string }>({});
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const ids = { name: useId(), goal: useId(), nameError: useId(), goalError: useId(), goalHint: useId() };
  const confirmRef = useRef<HTMLDivElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);

  const returnFocus = useRef(false);
  // Opening the confirm step moves focus into it; cancelling puts focus back on the delete button.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
    else if (returnFocus.current) { returnFocus.current = false; deleteRef.current?.focus(); }
  }, [confirming]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const result = withDetails(pack, { name, goal });
    if (!result.ok) { setErrors(result.errors); return; }
    const written = savePackage(userId, result.pack);
    if (!written.ok) { setErrors({ save: written.reason }); return; }
    setErrors({});
    setName(written.pack.name);
    setGoal(written.pack.goal ?? "");
    setSaved(true);
  };
  const cancelDelete = () => { returnFocus.current = true; setConfirming(false); };
  const edit = (change: () => void) => { change(); setSaved(false); };

  return <section className={styles.panel} aria-labelledby={`${ids.name}-title`}>
    <h3 id={`${ids.name}-title`}>Edit this package</h3>
    <p>Change its name or goal. Your goal is just a note to yourself: it is not a deadline and nothing changes when it passes.</p>
    <form onSubmit={save} noValidate>
      <div className={styles.field}>
        <label htmlFor={ids.name}>Package name</label>
        <input id={ids.name} value={name} onChange={(event) => edit(() => { setName(event.target.value); setErrors((current) => ({ ...current, name: undefined })); })} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? ids.nameError : undefined} autoComplete="off" />
        <div className={styles.fieldHint}><span>1 to {packageNameMax} characters</span><span aria-hidden="true">{name.trim().length}/{packageNameMax}</span></div>
        {errors.name && <p className={styles.error} id={ids.nameError} role="alert">{errors.name}</p>}
      </div>
      <div className={styles.field}>
        <label htmlFor={ids.goal}>Goal (optional)</label>
        <input id={ids.goal} value={goal} placeholder="For example: Year 1 pharmacy" onChange={(event) => edit(() => { setGoal(event.target.value); setErrors((current) => ({ ...current, goal: undefined })); })} aria-invalid={Boolean(errors.goal)} aria-describedby={errors.goal ? `${ids.goalError}` : ids.goalHint} autoComplete="off" />
        <div className={styles.fieldHint} id={ids.goalHint}><span>Up to {packageGoalMax} characters</span><span aria-hidden="true">{goal.trim().length}/{packageGoalMax}</span></div>
        {errors.goal && <p className={styles.error} id={ids.goalError} role="alert">{errors.goal}</p>}
      </div>
      <div className={styles.formRow}><button type="submit" className="button primary" style={{ minHeight: 42 }}>Save changes</button></div>
      <p className={styles.saved} role="status">{saved ? "Saved." : ""}</p>
      {errors.save && <p className={styles.error} role="alert">{errors.save}</p>}
    </form>

    <div className={styles.manage}>
      {addTopicsHref && <Link href={addTopicsHref}>+ Add topics</Link>}
      {!confirming
        ? <button ref={deleteRef} type="button" className={`${styles.mini} ${styles.danger}`} onClick={() => setConfirming(true)}>Delete this package…</button>
        : <div className={styles.confirm} ref={confirmRef} tabIndex={-1} role="group" aria-labelledby={`${ids.name}-confirm`} onKeyDown={(event) => { if (event.key === "Escape") cancelDelete(); }}>
          <p id={`${ids.name}-confirm`}><strong>Delete “{pack.name}”?</strong>The package is removed. The answers you have saved on its topics are kept, so your progress is still there if you build the package again.</p>
          <div className={styles.formRow}>
            <button type="button" className={`${styles.mini} ${styles.solidDanger}`} onClick={() => { removePackage(userId, pack.id); onDelete(); }}>Yes, delete package</button>
            <button type="button" className={styles.mini} onClick={cancelDelete}>Keep it</button>
          </div>
        </div>}
    </div>
  </section>;
}
