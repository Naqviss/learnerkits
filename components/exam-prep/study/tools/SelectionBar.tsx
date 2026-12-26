"use client";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { highlightColours, makeAnchor, MAX_QUOTE, type Anchor, type EntryPatch, type HighlightColour, type NoteEntry } from "@/lib/study/notes";
import { clearSelection, readSelection, type SelectionInfo } from "./selection";
import { ColourPicker, NoteEditor, RemoveButton } from "./parts";
import styles from "./tools.module.css";

type Rect = { top: number; left: number; bottom: number; right: number };
export type NewHighlight = { conceptId: string; anchor: Anchor; quote: string; colour: HighlightColour; text: string };

const shorten = (text: string) => { const flat = text.replace(/\s+/g, " "); return flat.length > 90 ? `${flat.slice(0, 87)}…` : flat; };

/**
 * The small bar that appears when text is selected in a lesson (choose a colour, or add a note), and the same bar for editing a highlight the
 * student pressed. On a phone it sits at the bottom of the screen. With the keyboard: select with Shift and the arrow keys, then press Alt+H.
 */
export function SelectionBar({ rootRef, entries, editing, onCloseEdit, onCreate, onEdit, onRemove }: {
  rootRef: RefObject<HTMLElement | null>;
  entries: readonly NoteEntry[];
  editing: { id: string; rect: Rect } | null;
  onCloseEdit: () => void;
  onCreate: (input: NewHighlight) => void;
  onEdit: (id: string, patch: EntryPatch) => void;
  onRemove: (id: string) => void;
}) {
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState("");
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  /** Pressing the bar can collapse the selection on some phones before the press registers; ignore selection changes for a moment. */
  const hold = useRef(0);
  locked.current = writing || editing !== null;

  useEffect(() => {
    let timer = 0;
    const check = () => {
      const root = rootRef.current;
      if (!root || locked.current || Date.now() < hold.current || bar.current?.contains(document.activeElement)) return;
      const info = readSelection(root);
      setSelection(info);
      if (!info) setWriting(false);
    };
    const onChange = () => { window.clearTimeout(timer); timer = window.setTimeout(check, 150); };
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.code === "KeyH" && bar.current) { event.preventDefault(); bar.current.querySelector<HTMLElement>("button:not([disabled])")?.focus(); }
    };
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(timer); document.removeEventListener("selectionchange", onChange); document.removeEventListener("keydown", onKey); };
  }, [rootRef]);

  const entry = editing ? entries.find((item) => item.id === editing.id) : undefined;
  const rect = entry && editing ? editing.rect : selection?.rect;
  const visible = Boolean(rect && (entry || selection));

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!rect || !root || !bar.current) { setPosition(null); return; }
    const box = root.getBoundingClientRect();
    setPosition({ top: rect.bottom - box.top + 8, left: Math.max(0, Math.min(rect.left - box.left, box.width - bar.current.offsetWidth)) });
  }, [rect, writing, rootRef, entry?.id, visible]);

  const done = (text: string) => { setMessage(text); clearSelection(); setSelection(null); setWriting(false); };
  const create = (colour: HighlightColour, text: string) => {
    if (!selection || selection.tooLong) return;
    onCreate({ conceptId: selection.conceptId, anchor: makeAnchor(selection.region, selection.text, selection.start, selection.end), quote: selection.quote, colour, text });
    done(`Highlight saved as ${highlightColours.find((item) => item.id === colour)!.label}${text ? ", with your note" : ""}.`);
  };
  const dismiss = () => { clearSelection(); setSelection(null); setWriting(false); onCloseEdit(); };

  return <>
    <p className={styles.srOnly} role="status">{message}</p>
    {visible && <div ref={bar} className={styles.bar} role="toolbar" aria-label={entry ? "Edit this highlight" : "Highlight the selected text"} style={position ? { top: position.top, left: position.left } : { visibility: "hidden" }}
      onPointerDownCapture={() => { hold.current = Date.now() + 1000; }}
      onMouseDown={(event) => { if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault(); }}
      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); dismiss(); } }}>
      {entry ? <>
        <p className={styles.barQuote}>“{shorten(entry.quote)}”</p>
        <NoteEditor key={entry.id} withColour initialColour={entry.colour} initialText={entry.text} saveLabel="Save changes" label="Your note on this highlight" autoFocus
          onSave={(text, colour) => { onEdit(entry.id, { text, colour: colour ?? entry.colour }); setMessage("Highlight updated."); onCloseEdit(); }} onCancel={onCloseEdit}
          extra={<RemoveButton label="this highlight" onConfirm={() => { onRemove(entry.id); setMessage("Highlight deleted."); onCloseEdit(); }} />} />
      </> : selection && (writing ? <>
        <p className={styles.barQuote}>“{shorten(selection.quote)}”</p>
        <NoteEditor withColour initialColour="yellow" saveLabel="Save highlight and note" autoFocus onSave={(text, colour) => create(colour ?? "yellow", text)} onCancel={dismiss} />
      </> : <>
        <p className={styles.barQuote}>“{shorten(selection.quote)}”</p>
        {selection.tooLong
          ? <p className={styles.barWarn}>That is {selection.quote.length} characters. Select up to {MAX_QUOTE} to highlight it.</p>
          : <>
            <ColourPicker onChange={(colour) => colour && create(colour, "")} label="Highlight the selection as" />
            <div className={styles.row}><button type="button" className="button" onClick={() => setWriting(true)}>Highlight and add a note…</button></div>
          </>}
      </>)}
    </div>}
  </>;
}
