"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { placePopover, type GlossaryLike } from "@/lib/study/glossary";
import { RichLine } from "../RichText";
import styles from "./tools.module.css";

// A word in a lesson that is one of the concept's own glossary terms. It is a real button with a dotted underline. Pressing it (click, tap,
// Enter or Space) opens a small non-modal dialog with the definition and the mark-scheme wording. Escape closes it and returns focus to the word,
// as does the Close button and Tab (the dialog sits at the end of the page, so Tab would otherwise jump to the footer). Pressing anywhere else
// closes it too, and only one is open at a time.

let current: { id: string; close: () => void } | null = null;

export function GlossaryTerm({ entry, children }: { entry: GlossaryLike; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null), dialog = useRef<HTMLDivElement>(null), close = useRef<HTMLButtonElement>(null);
  const id = useId();

  const hideSelf = useRef<() => void>(() => undefined);
  const hide = (returnFocus: boolean) => {
    setOpen(false); setPosition(null);
    if (current?.id === id) current = null;
    if (returnFocus) button.current?.focus();
  };
  hideSelf.current = () => hide(false);

  const toggle = () => {
    if (open) { hide(true); return; }
    current?.close();
    current = { id, close: () => hideSelf.current() };
    setOpen(true);
  };

  // Place the dialog next to the word once it has a size, then move focus into it.
  useLayoutEffect(() => {
    if (!open || !button.current || !dialog.current) return;
    const anchor = button.current.getBoundingClientRect(), box = dialog.current.getBoundingClientRect();
    const spot = placePopover(anchor, { width: box.width, height: box.height }, { width: document.documentElement.clientWidth, height: window.innerHeight }, { x: window.scrollX, y: window.scrollY });
    setPosition({ left: spot.left, top: spot.top });
  }, [open]);
  useEffect(() => { if (open && position) close.current?.focus({ preventScroll: true }); }, [open, position !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); hide(true); } };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!dialog.current?.contains(target) && !button.current?.contains(target)) hide(false);
    };
    const onResize = () => hide(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("resize", onResize);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); window.removeEventListener("resize", onResize); };
  }); // re-bound each render so `hide` is never stale

  useEffect(() => () => { if (current?.id === id) current = null; }, [id]);

  return <>
    <button ref={button} type="button" className={styles.term} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} title={`Show the definition of ${entry.term}`} onClick={toggle}>{children}</button>
    {open && typeof document !== "undefined" && createPortal(
      <div ref={dialog} id={id} role="dialog" aria-modal="false" aria-labelledby={`${id}-t`} className={styles.popover} style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: "hidden" }}
        onKeyDown={(event) => { if (event.key === "Tab") { event.preventDefault(); hide(true); } }}>
        <h5 id={`${id}-t`}>{entry.term}</h5>
        <p><RichLine text={entry.definition} /></p>
        <p className={styles.scheme}><b>In the exam</b>{" "}<RichLine text={entry.markScheme} /></p>
        <button ref={close} type="button" className={styles.linkButton} onClick={() => hide(true)}>Close</button>
      </div>, document.body)}
  </>;
}
