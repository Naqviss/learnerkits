"use client";
import { useState } from "react";
import type { EntryPatch, Located, NoteEntry } from "@/lib/study/notes";
import { dayKey } from "@/lib/study/dates";
import { ColourTag, NoteEditor, RemoveButton } from "./parts";
import styles from "./tools.module.css";

/**
 * The student's own notes and highlights for one concept, at the end of its lesson. This is also the keyboard and screen reader way to
 * edit or delete a highlight, and the place to write a free note about the whole lesson.
 */
export function NotesPanel({ conceptId, title, entries, located, onAdd, onEdit, onRemove, onShow }: {
  conceptId: string;
  title: string;
  entries: readonly NoteEntry[];
  located: ReadonlyMap<string, Located | null>;
  onAdd: (text: string) => void;
  onEdit: (id: string, patch: EntryPatch) => void;
  onRemove: (id: string) => void;
  onShow: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const mine = [...entries].sort((a, b) => a.createdAt - b.createdAt);
  return <section className={styles.panel} aria-label={`Your notes on ${title}`} id={`notes-${conceptId}`}>
    <div className={styles.panelHead}>
      <h4>Your notes{mine.length > 0 && <span className={styles.count}>{mine.length}</span>}</h4>
      {!adding && <button type="button" className="button" onClick={() => setAdding(true)}>Add a note</button>}
    </div>
    {mine.length === 0 && !adding && <p className={styles.hint}>Select a sentence in this lesson to highlight it in a colour, or add a note of your own. With a keyboard, select with Shift and the arrow keys, then press Alt+H. Everything is saved in this browser, for you only.</p>}
    {adding && <NoteEditor autoFocus saveLabel="Save note" label={`Your note on ${title}`} onSave={(text) => { if (text) onAdd(text); setAdding(false); }} onCancel={() => setAdding(false)} />}
    <ul className={styles.entries}>
      {mine.map((entry) => {
        const spot = entry.kind === "highlight" ? located.get(entry.id) : undefined;
        return <li key={entry.id} id={`note-${entry.id}`} className={styles.entry}>
          <div className={styles.entryTop}>
            <ColourTag colour={entry.colour} />
            <span className={styles.when}>{entry.kind === "highlight" ? "Highlight" : "Note"} · {dayKey(entry.createdAt)}</span>
            {entry.moved && <span className={styles.moved}>Moved</span>}
          </div>
          {entry.quote && <blockquote className={styles.quote} data-colour={entry.colour ?? "none"}>{entry.quote}</blockquote>}
          {entry.moved && <p className={styles.hint}>This passage has changed or moved in the lesson, so it is no longer marked there. Your note is kept.</p>}
          {editing === entry.id
            ? <NoteEditor key={entry.id} withColour={entry.kind === "highlight"} initialColour={entry.colour} initialText={entry.text} saveLabel="Save changes" autoFocus
                onSave={(text, colour) => { if (entry.kind === "note" && !text) return; onEdit(entry.id, { text, ...(entry.kind === "highlight" && colour ? { colour } : {}) }); setEditing(null); }} onCancel={() => setEditing(null)} />
            : <>
              {entry.text && <p className={styles.noteText}>{entry.text}</p>}
              <div className={styles.row}>
                <button type="button" className={styles.linkButton} onClick={() => setEditing(entry.id)}>{entry.text || entry.kind === "note" ? "Edit" : "Add a note"}<span className={styles.srOnly}> {entry.kind === "highlight" ? "this highlight" : "this note"}</span></button>
                {spot && <button type="button" className={styles.linkButton} onClick={() => onShow(entry.id)}>Show in lesson</button>}
                <RemoveButton label={entry.kind === "highlight" ? "this highlight" : "this note"} onConfirm={() => onRemove(entry.id)} />
              </div>
            </>}
        </li>;
      })}
    </ul>
  </section>;
}
