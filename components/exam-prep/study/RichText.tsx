import { Fragment, type ReactNode } from "react";
import { atomise, parsePieces, parseRich, type Atom, type MarkSpan, type Piece, type TermSpan } from "@/lib/study/richtext";

// Concept text is plain: paragraphs separated by a blank line, "- " bullet lines and **bold**. Nothing else is
// interpreted, and nothing is ever inserted as HTML.
//
// A lesson can pass `annotate` to draw the student's highlights and to turn glossary words into buttons. Offsets in an
// annotation count characters of the region's text: every paragraph and bullet in order, joined by one line break
// (regionText in lib/study/richtext.ts). Without `annotate`, or where nothing touches a line, the output is the same as ever.

/** What to draw over a region of text. */
export type Annotate = {
  marks: readonly MarkSpan[];
  terms: readonly TermSpan[];
  /** Wraps one piece of a highlight. `ids` are the highlights covering it, newest first; `first` and `last` say whether it begins or ends the drawn one. */
  renderMark: (ids: string[], children: ReactNode, edge: { first: boolean; last: boolean }, key: string) => ReactNode;
  /** Wraps the pieces of one glossary word. `entry` indexes the concept's glossary. */
  renderTerm: (entry: number, children: ReactNode, key: string) => ReactNode;
};

const plain = (pieces: readonly Piece[]) => pieces.map((piece, index) => piece.bold ? <strong key={index}>{piece.text}</strong> : piece.text);

/** The text of one piece cut at highlight edges, each cut inside a <mark> where a highlight covers it. */
function markNode(atom: Atom, annotate: Annotate, key: string): ReactNode {
  if (!atom.marks.length) return atom.text;
  const top = annotate.marks.find((mark) => mark.id === atom.marks[0])!;
  return annotate.renderMark(atom.marks, atom.text, { first: top.start === atom.start, last: top.end === atom.end }, key);
}

/** One line (paragraph, bullet or a single RichLine) starting at `start` in its region's text, with annotations drawn in. */
function Line({ pieces, start, annotate }: { pieces: readonly Piece[]; start: number; annotate?: Annotate }) {
  const end = start + pieces.reduce((sum, piece) => sum + piece.text.length, 0);
  if (!annotate || !(annotate.marks.some((mark) => mark.start < end && mark.end > start) || annotate.terms.some((term) => term.start < end && term.end > start))) return <>{plain(pieces)}</>;
  const atoms = atomise(pieces as Piece[], start, annotate.marks, annotate.terms);
  // A glossary word that sits inside one piece goes inside that piece's <strong>; one that runs across pieces ("**relative** atomic mass") wraps them.
  const straddles = (term: number) => new Set(atoms.filter((atom) => atom.term === term).map((atom) => atom.piece)).size > 1;
  const inner = (run: Atom[]): ReactNode[] => {
    const nodes: ReactNode[] = [];
    for (let index = 0; index < run.length;) {
      const atom = run[index];
      if (atom.term === null) { nodes.push(markNode(atom, annotate, `m${atom.start}`)); index += 1; continue; }
      const group: Atom[] = [];
      while (index < run.length && run[index].term === atom.term) { group.push(run[index]); index += 1; }
      nodes.push(annotate.renderTerm(annotate.terms[atom.term].entry, group.map((item) => markNode(item, annotate, `m${item.start}`)), `t${group[0].start}`));
    }
    return nodes;
  };
  const out: ReactNode[] = [];
  for (let index = 0; index < atoms.length;) {
    const atom = atoms[index];
    if (atom.term !== null && straddles(atom.term)) {
      const group: Atom[] = [];
      while (index < atoms.length && atoms[index].term === atom.term) { group.push(atoms[index]); index += 1; }
      out.push(annotate.renderTerm(annotate.terms[atom.term].entry, group.map((item) => { const node = markNode(item, annotate, `m${item.start}`); return item.bold ? <strong key={`s${item.start}`}>{node}</strong> : node; }), `t${group[0].start}`));
      continue;
    }
    const run: Atom[] = [];
    while (index < atoms.length && atoms[index].piece === atom.piece && !(atoms[index].term !== null && straddles(atoms[index].term!))) { run.push(atoms[index]); index += 1; }
    out.push(atom.bold ? <strong key={`p${run[0].start}`}>{inner(run)}</strong> : <Fragment key={`p${run[0].start}`}>{inner(run)}</Fragment>);
  }
  return <>{out}</>;
}

/** Paragraphs and bullets. `region` names the part of the lesson this is (kept as data-region for the notes tools). */
export function RichText({ text, className, region, annotate }: { text: string; className?: string; region?: string; annotate?: Annotate }) {
  let offset = 0, started = false;
  const place = (line: readonly Piece[]) => {
    const length = line.reduce((sum, piece) => sum + piece.text.length, 0);
    if (length === 0) return offset;
    if (started) offset += 1;
    started = true;
    const start = offset;
    offset += length;
    return start;
  };
  const blocks = parseRich(text).map((block, index) => block.kind === "p"
    ? <p key={index}><Line pieces={block.line} start={place(block.line)} annotate={annotate} /></p>
    : <ul key={index}>{block.items.map((item, at) => <li key={at}><Line pieces={item} start={place(item)} annotate={annotate} /></li>)}</ul>);
  return <div className={className} data-region={region}>{blocks}</div>;
}

/** One line of text with **bold**, for headings, options and short statements. Starts at offset 0 of its region. */
export function RichLine({ text, annotate }: { text: string; annotate?: Annotate }) {
  return <Line pieces={parsePieces(text)} start={0} annotate={annotate} />;
}
