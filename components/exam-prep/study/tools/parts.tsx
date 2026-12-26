"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { colourLabel, highlightColours, MAX_NOTE, type HighlightColour } from "@/lib/study/notes";
import styles from "./tools.module.css";

/** A highlight colour named in words, with a swatch that also carries the line style the highlight is drawn with. */
export function ColourTag({ colour }: { colour: HighlightColour | null }) {
  return <span className={styles.tag} data-colour={colour ?? "none"}><span className={styles.swatch} aria-hidden="true" />{colourLabel(colour)}</span>;
}

/** Choose one highlight colour. Buttons show the colour's name; the chosen one is pressed. */
export function ColourPicker({ value, onChange, allowNone = false, label = "Highlight colour" }: { value?: HighlightColour | null; onChange: (colour: HighlightColour | null) => void; allowNone?: boolean; label?: string }) {
  return <div className={styles.colours} role="group" aria-label={label}>
    {allowNone && <button type="button" className={styles.colourButton} data-colour="none" aria-pressed={value === undefined ? undefined : value === null} onClick={() => onChange(null)}><span className={styles.swatch} aria-hidden="true" />No colour</button>}
    {highlightColours.map((item) => <button key={item.id} type="button" className={styles.colourButton} data-colour={item.id} aria-pressed={value === undefined ? undefined : value === item.id} title={item.hint} onClick={() => onChange(item.id)}><span className={styles.swatch} aria-hidden="true" />{item.label}</button>)}
  </div>;
}

/** A note box with a colour choice. Saves only when the student presses Save. */
export function NoteEditor({ initialText = "", initialColour = null, withColour = false, allowNoColour = false, saveLabel = "Save", label = "Your note", autoFocus = false, onSave, onCancel, extra }: {
  initialText?: string; initialColour?: HighlightColour | null; withColour?: boolean; allowNoColour?: boolean; saveLabel?: string; label?: string; autoFocus?: boolean;
  onSave: (text: string, colour: HighlightColour | null) => void; onCancel: () => void; extra?: ReactNode;
}) {
  const [text, setText] = useState(initialText), [colour, setColour] = useState<HighlightColour | null>(initialColour);
  const id = useId(), area = useRef<HTMLTextAreaElement>(null);
  return <form className={styles.editor} onSubmit={(event) => { event.preventDefault(); onSave(text.trim(), colour); }}>
    {withColour && <ColourPicker value={colour} onChange={setColour} allowNone={allowNoColour} />}
    <label htmlFor={id}>{label}</label>
    <textarea id={id} ref={area} rows={3} maxLength={MAX_NOTE} value={text} autoFocus={autoFocus} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onCancel(); } }} placeholder="Write it in your own words. It is saved in this browser only." />
    <small>{text.length} of {MAX_NOTE} characters</small>
    <div className={styles.row}>
      <button type="submit" className="button primary" disabled={!text.trim() && !withColour}>{saveLabel}</button>
      <button type="button" className="button" onClick={onCancel}>Cancel</button>
      {extra}
    </div>
  </form>;
}

/** A delete button that asks once. */
export function RemoveButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className={styles.linkButton} onClick={() => setAsking(true)}>Delete<span className={styles.srOnly}> {label}</span></button>;
  return <span className={styles.confirm} role="group" aria-label={`Delete ${label}?`}>
    Delete this?
    <button type="button" className={styles.linkButton} onClick={onConfirm} autoFocus>Yes, delete</button>
    <button type="button" className={styles.linkButton} onClick={() => setAsking(false)}>Keep it</button>
  </span>;
}
