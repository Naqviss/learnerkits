'use client';

import { useEffect, useRef, useState } from 'react';
import { MoleculeThumbnail } from './BuilderIcon';
import { formula, subscript, type Structure } from '@/lib/simulations/chemistry/builder';
import { libraryGroups } from '@/lib/simulations/chemistry/kit';
import { molecularAliases } from '@/lib/simulations/chemistry/library';
import {
  atomCounts, challengeGroups, challengeTarget, challenges, checkStructure, identify, identifyMolecule, isBalanced, knownMolecules, missionChecklist, molecule, nextMission, properties, reactionGroups, reactions, sideCounts, solves,
} from '@/lib/simulations/chemistry/kit';
import { structureInfo } from '@/lib/simulations/chemistry/structureInfo';
import { percentComposition } from '@/lib/simulations/chemistry/practice';
import { MAX_SAVED, deleteMolecule, renameMolecule, saveMolecule, useSavedMolecules, useSolvedChallenges } from '@/lib/app/myMolecules';
import styles from './kitButtons.module.css';
import kit from './kit.module.css';

type Load = (structure: Structure, name: string) => void;
const Sub = ({ text }: { text: string }) => <>{text.split(/(\d+)/).map((p, i) => /^\d+$/.test(p) ? <sub key={i}>{p}</sub> : p)}</>;
const mass = (m: number | null) => m === null ? 'Not available' : `${m.toFixed(2)} g/mol`;

export function SavedPanel({ structure, onLoad }: { structure: Structure; onLoad: Load }) {
  const saved = useSavedMolecules();
  const [name, setName] = useState(''), [note, setNote] = useState('');
  const [editing, setEditing] = useState<string | null>(null), [draft, setDraft] = useState('');
  const suggestion = identify(structure) ?? '';
  const save = () => {
    if (!structure.atoms.length) { setNote('Build something first.'); return; }
    if (saveMolecule(name || suggestion || subscript(formula(structure)), structure)) { setName(''); setNote('Saved to My molecules.'); }
    else setNote(`You can keep ${MAX_SAVED} molecules. Delete one to save another.`);
  };
  return <div className={kit.stack}>
    <div className={kit.saveRow}>
      <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={suggestion || 'Name this molecule'} aria-label="Molecule name" />
      <button className={styles.primary} onClick={save} disabled={!structure.atoms.length}>Save</button>
    </div>
    <p className={styles.muted} role="status">{note || `${saved.length} of ${MAX_SAVED} saved on this device.`}</p>
    {saved.length === 0 ? <p className={styles.muted}>Nothing saved yet. Build a molecule, then tap Save.</p>
      : <ul className={kit.cards}>{saved.map((m) => <li key={m.id}>
        <MoleculeThumbnail structure={m.structure} />
        <div className={kit.cardText}>
          {editing === m.id
            ? <input autoFocus value={draft} maxLength={60} aria-label={`Rename ${m.name}`} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { renameMolecule(m.id, draft); setEditing(null); } if (e.key === 'Escape') setEditing(null); }} />
            : <b>{m.name}</b>}
          <small><Sub text={formula(m.structure)} /> · {m.structure.atoms.length} atoms</small>
        </div>
        <div className={kit.cardActions}>
          <button className={styles.secondary} onClick={() => onLoad(m.structure, m.name)}>Open</button>
          {editing === m.id
            ? <button className={styles.secondary} onClick={() => { renameMolecule(m.id, draft); setEditing(null); }}>Done</button>
            : <button className={styles.secondary} onClick={() => { setEditing(m.id); setDraft(m.name); }} aria-label={`Rename ${m.name}`}>Rename</button>}
          <button className={styles.danger} onClick={() => { if (window.confirm(`Delete “${m.name}”?`)) deleteMolecule(m.id); }} aria-label={`Delete ${m.name}`}>Delete</button>
        </div>
      </li>)}</ul>}
  </div>;
}

export function CheckPanel({ structure }: { structure: Structure }) {
  const result = checkStructure(structure), p = properties(structure), known = structure.atoms.length <= 40 ? identifyMolecule(structure) : null, name = known?.name;
  const info = known ? structureInfo(structure, known.key) : null;
  const composition = p.mass !== null ? percentComposition(atomCounts(structure)) : [];
  return <div className={kit.stack}>
    <div className={kit.verdict} data-ok={result.ok}>
      <strong>{!structure.atoms.length ? 'Nothing to check yet' : result.ok ? 'Looks like a complete molecule' : 'Not finished yet'}</strong>
      {name && <span>It matches <b>{name}</b>.</span>}
      {known?.fact && <span>{known.fact}</span>}
      {known?.tip && <span><b>How to recognise it:</b> {known.tip}</span>}
    </div>
    {info && <dl className={kit.props}>
      <div><dt>Functional groups</dt><dd>{info.groups.length ? info.groups.join(', ') : 'None (no C=O, OH, NH or similar)'}</dd></div>
      <div><dt>Rings</dt><dd>{info.rings}</dd></div>
      {info.unsaturation !== null && <div><dt>Degrees of unsaturation</dt><dd>{info.unsaturation}</dd></div>}
      {info.isomers.length > 0 && <div><dt>Same formula, different molecule</dt><dd>{info.isomers.slice(0, 8).join(', ')}{info.isomers.length > 8 ? ` and ${info.isomers.length - 8} more` : ''}</dd></div>}
    </dl>}
    <ul className={kit.checks}>{result.items.map((item) => <li key={item.text} data-kind={item.kind}><i aria-hidden="true">{item.kind === 'good' ? '✓' : '!'}</i>{item.text}</li>)}</ul>
    {structure.atoms.length > 0 && <dl className={kit.props}>
      <div><dt>Formula</dt><dd><Sub text={p.formula} /></dd></div>
      <div><dt>Molar mass</dt><dd>{mass(p.mass)}</dd></div>
      <div><dt>Atoms</dt><dd>{p.atoms}</dd></div>
      <div><dt>Bonds</dt><dd>{p.bonds}{p.bonds ? ` (${p.single} single, ${p.double} double, ${p.triple} triple)` : ''}</dd></div>
      <div><dt>Pieces</dt><dd>{p.pieces}</dd></div>
      <div><dt>Net charge</dt><dd>{p.charge > 0 ? '+' : ''}{p.charge}</dd></div>
      {composition.length > 1 && <div><dt>Mass %</dt><dd>{composition.map((c) => `${c.element} ${c.percent.toFixed(1)}%`).join(' · ')}</dd></div>}
    </dl>}
    <p className={styles.muted}>The check uses the usual number of bonds for each element. It does not predict shape or polarity: use the Molecular Geometry lab for those.</p>
  </div>;
}

type Option = { id: string; label: string; structure: Structure };
export function ComparePanel({ structure }: { structure: Structure }) {
  const saved = useSavedMolecules();
  const options: Option[] = [
    ...(structure.atoms.length ? [{ id: 'now', label: 'My current build', structure }] : []),
    ...saved.map((m) => ({ id: `s:${m.id}`, label: `${m.name} (saved)`, structure: m.structure })),
    ...knownMolecules.map((m) => ({ id: `k:${m.key}`, label: m.name, structure: m.structure })),
  ];
  const [a, setA] = useState('k:Water'), [b, setB] = useState('k:Methane');
  const find = (id: string) => options.find((o) => o.id === id) ?? options[0];
  const side = (id: string, set: (v: string) => void, which: string) => {
    const o = find(id), p = properties(o.structure);
    return <div className={kit.side}>
      <select value={o.id} onChange={(e) => set(e.target.value)} aria-label={`Molecule ${which}`}>{options.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
      <MoleculeThumbnail structure={o.structure} />
      <b><Sub text={p.formula} /></b>
      <small>{identify(o.structure) ?? 'Unnamed'}</small>
    </div>;
  };
  const pa = properties(find(a).structure), pb = properties(find(b).structure);
  const rows: [string, string, string][] = [
    ['Molar mass', mass(pa.mass), mass(pb.mass)], ['Atoms', String(pa.atoms), String(pb.atoms)], ['Bonds', String(pa.bonds), String(pb.bonds)],
    ['Single bonds', String(pa.single), String(pb.single)], ['Double bonds', String(pa.double), String(pb.double)], ['Triple bonds', String(pa.triple), String(pb.triple)],
  ];
  return <div className={kit.stack}>
    <div className={kit.compare}>{side(a, setA, 'A')}{side(b, setB, 'B')}</div>
    <table className={kit.table}><thead><tr><th scope="col">Property</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
      <tbody>{rows.map(([label, x, y]) => <tr key={label}><th scope="row">{label}</th><td data-diff={x !== y}>{x}</td><td data-diff={x !== y}>{y}</td></tr>)}</tbody></table>
  </div>;
}

function Checklist({ target, structure }: { target: Structure; structure: Structure }) {
  const items = missionChecklist(target, structure);
  return <ul className={kit.checklist} aria-label="Checklist">{items.map((i) => <li key={i.text} data-done={i.done}>
    <i aria-hidden="true">{i.done ? '✓' : ''}</i><span>{i.text}</span>{i.count ? <b>{i.have}/{i.need}</b> : null}
  </li>)}</ul>;
}

export function ChallengesPanel({ structure, onStart, focus, onFocus }: { structure: Structure; onStart: () => void; focus?: string | null; onFocus?: (id: string | null) => void }) {
  const solved = useSolvedChallenges();
  const [openState, setOpen] = useState<string | null>(focus ?? null), [hint, setHint] = useState<string | null>(null);
  const open = openState;
  const done = challenges.filter((c) => solved.includes(c.id)).length;
  const next = nextMission(solved);
  const focused = focus ? challenges.find((c) => c.id === focus) : null;
  const toggle = (id: string) => { const value = open === id ? null : id; setOpen(value); if (value) onFocus?.(value); };
  return <div className={kit.stack}>
    <div className={kit.progress}><strong>{done} of {challenges.length} solved</strong><progress max={challenges.length} value={done} aria-label="Challenges solved" /></div>
    {(focused ?? next) && (() => {
      const c = (focused ?? next)!, live = solves(c, structure);
      return <section className={kit.missionCard} aria-labelledby="mission-title">
        <small>{focused ? 'Current mission' : 'Next mission'} · {c.group}</small>
        <h3 id="mission-title">{c.title}</h3>
        <p>{c.task}</p>
        <Checklist target={challengeTarget(c)} structure={structure} />
        {live ? <p className={kit.missionDone} role="status">✓ Your build matches. {solved.includes(c.id) ? 'Solved!' : ''}</p> : <p className={styles.muted}>Tip: {c.hint}</p>}
        <div className={kit.cardActions}>
          {!focused && <button className={styles.primary} onClick={() => { onFocus?.(c.id); onStart(); }}>Start this mission</button>}
          {focused && live && next && next.id !== c.id && <button className={styles.primary} onClick={() => { onFocus?.(next.id); setOpen(next.id); onStart(); }}>Next mission: {next.title}</button>}
          {focused && !live && <button className={styles.secondary} onClick={onStart}>Clear and start again</button>}
        </div>
      </section>;
    })()}
    {challengeGroups.map((group, gi) => {
      const list = challenges.filter((c) => c.group === group), got = list.filter((c) => solved.includes(c.id)).length;
      return <details key={group} className={kit.group} open={list.some((c) => c.id === open) || (!open && gi === 0)}>
        <summary><b>{group}</b><span>{got}/{list.length}</span></summary>
        <ul className={kit.challenges}>{list.map((c) => {
          const isDone = solved.includes(c.id), live = solves(c, structure);
          return <li key={c.id} data-done={isDone}>
            <button className={kit.challengeHead} aria-expanded={open === c.id} onClick={() => toggle(c.id)}>
              <i aria-hidden="true">{isDone ? '✓' : ''}</i><span><b>{c.title}</b><small>{isDone ? 'Solved' : live ? 'Your build matches!' : 'Not solved'}</small></span>
            </button>
            {open === c.id && <div className={kit.challengeBody}>
              <p>{c.task}</p>
              <Checklist target={challengeTarget(c)} structure={structure} />
              <button className={styles.secondary} onClick={() => setHint(hint === c.id ? null : c.id)}>{hint === c.id ? 'Hide hint' : 'Show hint'}</button>
              {hint === c.id && <><p className={styles.muted}>{c.hint}</p><MoleculeThumbnail structure={challengeTarget(c)} /></>}
              <button className={styles.primary} onClick={() => { onFocus?.(c.id); onStart(); }}>Start with an empty workspace</button>
            </div>}
          </li>;
        })}</ul>
      </details>;
    })}
  </div>;
}

export function ReactionsPanel({ onLoad }: { onLoad: Load }) {
  const [id, setId] = useState(reactions[0].id), [t, setT] = useState(0), [playing, setPlaying] = useState(false);
  const reaction = reactions.find((r) => r.id === id)!;
  const frame = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() - t * 3000;
    const tick = (now: number) => { const next = Math.min(1, (now - start) / 3000); setT(next); if (next < 1) frame.current = requestAnimationFrame(tick); else setPlaying(false); };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
  const phase = t < .34 ? 'Bonds in the reactants break' : t < .67 ? 'Atoms rearrange' : 'New bonds form in the products';
  const side = (items: [number, string][], opacity: number) => <div className={kit.reactSide} style={{ opacity, transform: `scale(${.92 + opacity * .08})` }}>
    {items.map(([n, key], i) => <div key={`${key}${i}`} className={kit.species}>
      <MoleculeThumbnail structure={molecule(key).structure} /><b>{n > 1 ? `${n} × ` : ''}{molecule(key).name}</b>
    </div>)}
  </div>;
  const before = sideCounts(reaction.reactants), after = sideCounts(reaction.products);
  const equation = (items: [number, string][]) => items.map(([n, k]) => `${n > 1 ? n : ''}${subscript(formula(molecule(k).structure))}`).join(' + ');
  return <div className={kit.stack}>
    <select value={id} onChange={(e) => { setId(e.target.value); setT(0); setPlaying(false); }} aria-label={`Choose a reaction (${reactions.length})`}>{reactionGroups.map((g) => <optgroup key={g} label={g}>{reactions.filter((r) => r.group === g).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>)}</select>
    <p className={kit.equation}>{equation(reaction.reactants)} → {equation(reaction.products)}</p>
    <div className={kit.stage} aria-label="Reaction animation">
      {side(reaction.reactants, 1 - Math.min(1, t * 1.4))}
      {side(reaction.products, Math.max(0, (t - .3) * 1.4))}
    </div>
    <p className={kit.phase} role="status">{phase}</p>
    <div className={kit.controls}>
      <button className={styles.primary} onClick={() => { if (t >= 1) setT(0); setPlaying(!playing); }}>{playing ? 'Pause' : t >= 1 ? 'Replay' : 'Play'}</button>
      <input type="range" min="0" max="1" step="0.01" value={t} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} aria-label="Reaction progress" />
    </div>
    <table className={kit.table}><caption>Atoms are only rearranged, never lost</caption>
      <thead><tr><th scope="col">Atom</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
      <tbody>{Object.keys(before).map((el) => <tr key={el}><th scope="row">{el}</th><td>{before[el]}</td><td>{after[el]}</td></tr>)}</tbody></table>
    <p className={styles.muted}>{reaction.note} {isBalanced(reaction) ? '' : 'This equation is not balanced.'}</p>
    <p className={styles.muted}>A simplified picture: the animation fades between reactants and products and does not show real atom paths.</p>
    <div className={kit.cardActions}>{[...new Set([...reaction.reactants, ...reaction.products].map(([, k]) => k))].map((k) =>
      <button key={k} className={styles.secondary} onClick={() => onLoad(molecule(k).structure, molecule(k).name)}>Open {molecule(k).name} in Builder</button>)}</div>
  </div>;
}

/** Every molecule in the library, searchable by name, alias or formula, grouped by kind. */
export function LibraryPanel({ onLoad }: { onLoad: Load }) {
  const [query, setQuery] = useState(''), [group, setGroup] = useState('All');
  const needle = query.toLowerCase().replace(/\s+/g, '');
  const shown = libraryGroups
    .filter((g) => group === 'All' || g.group === group)
    .map((g) => ({ ...g, molecules: g.molecules.filter((m) => !needle || [m.name, ...(molecularAliases[m.name] ?? [])].some((n) => n.toLowerCase().replace(/\s+/g, '').includes(needle)) || formula(m.structure).toLowerCase().includes(needle)) }))
    .filter((g) => g.molecules.length);
  return <div className={kit.stack}>
    <input type="search" className={kit.librarySearch} placeholder="Search: caffeine, aspirin, C2H6O…" aria-label="Search molecules" value={query} onChange={(e) => setQuery(e.target.value)} />
    <div className={kit.libraryChips} role="group" aria-label="Molecule group">
      {['All', ...libraryGroups.map((g) => g.group)].map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{g}</button>)}
    </div>
    {shown.map((g) => <section key={g.group} aria-label={g.group}>
      <h3 className={kit.libraryHeading}>{g.group} · {g.molecules.length}</h3>
      <div className={kit.libraryGrid}>
        {g.molecules.map((m) => <button key={m.key} type="button" onClick={() => onLoad(m.structure, m.name)}><MoleculeThumbnail structure={m.structure} /><b>{subscript(formula(m.structure))}</b><span>{m.name}</span></button>)}
      </div>
    </section>)}
    {!shown.length && <p className={styles.muted}>No molecule matches “{query}”. Try a name or a formula such as C2H6O.</p>}
    <p className={styles.muted}>Opening a molecule from the library does not count toward challenges: build it yourself for that.</p>
  </div>;
}
