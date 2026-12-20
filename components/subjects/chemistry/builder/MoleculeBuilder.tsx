'use client';

import { saveKitFile } from '@/lib/save-kit-file';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AppSheet } from '@/components/app/AppSheet';
import { elements, elementBySymbol, familyColors, neutralValences } from '@/lib/simulations/chemistry/elements';
import { addAtom, atomGuide, bondSum, builderPresets, connect, emptyStructure, fillHydrogens, formula, subscript, removeAtom, toMol, toXYZ, valenceNotes, MAX_ATOMS, parseStructure, type Structure } from '@/lib/simulations/chemistry/builder';
import { challengeTarget, challenges, identify, libraryGroups, missionChecklist, parseAny, solves } from '@/lib/simulations/chemistry/kit';
import { molecularAliases } from '@/lib/simulations/chemistry/library';
import { markSolved, useSolvedChallenges } from '@/lib/app/myMolecules';
import { dailyChallenge, localDay, markDailyBuild, recordActivity } from '@/lib/app/progress';
import { getMoleculeReference } from '@/lib/seo/molecules';
import { structureFromMolecule } from '../moleculeToStructure';
import { BuilderScene, type Representation, type SceneActions } from './BuilderScene';
import { BuilderIcon, ElementOrb, MoleculeThumbnail, type BuilderIconName } from './BuilderIcon';
import { CheckPanel, ChallengesPanel, ComparePanel, ReactionsPanel, SavedPanel } from './KitPanels';
import styles from './builder.module.css';

const STORAGE = 'learnerkits-molecular-workspace-v1';
type Tool = 'Select' | 'Move' | 'Bond' | 'Measure' | 'Delete';
type Panel = 'Elements' | 'Atom' | 'Library' | 'Saved' | 'Atoms' | 'Check' | 'Compare' | 'Challenges' | 'Reactions';
const tools: Tool[] = ['Select', 'Move', 'Bond', 'Measure', 'Delete'];
const panels: Panel[] = ['Elements', 'Atom', 'Library', 'Saved', 'Check', 'Challenges', 'Reactions', 'Compare', 'Atoms'];
const toolIcons: Record<Tool, BuilderIconName> = { Select: 'select', Move: 'move', Bond: 'bond', Measure: 'measure', Delete: 'delete' };
const toolHints: Record<Tool, string> = {
  Select: 'Tap an atom to select it.',
  Move: 'Drag an atom to move it.',
  Bond: 'Tap two atoms to bond them.',
  Measure: 'Tap 2 atoms for distance, 3 for angle.',
  Delete: 'Tap an atom or bond to delete it.',
};
const bondOrders = [{ value: 1, label: 'Single', mark: '—' }, { value: 2, label: 'Double', mark: '═' }, { value: 3, label: 'Triple', mark: '≡' }] as const;
type History = { past: Structure[]; present: Structure; future: Structure[] };

export function MoleculeBuilder({ locale: _locale }: { locale: string }) {
  const [history, setHistory] = useState<History>({ past: [], present: builderPresets[5].structure, future: [] });
  const structure = history.present;
  const [selected, setSelected] = useState<number | null>(2), [element, setElement] = useState('C'), [order, setOrder] = useState<1 | 2 | 3>(1), [tool, setTool] = useState<Tool>('Select');
  const [query, setQuery] = useState(''), [family, setFamily] = useState('All'), [measured, setMeasured] = useState<number[]>([]);
  const [libraryQuery, setLibraryQuery] = useState(''), [libraryGroup, setLibraryGroup] = useState('All');
  const [focusChallenge, setFocusChallenge] = useState<string | null>(null);
  const [representation, setRepresentation] = useState<Representation>('Ball & stick'), [labels, setLabels] = useState(true), [rotate, setRotate] = useState(false);
  const [message, setMessage] = useState(toolHints.Select);
  const [panel, setPanel] = useState<Panel>('Elements');
  const [sheet, setSheet] = useState<'menu' | 'periodic' | null>(null);
  const [fitKey, setFitKey] = useState(0);
  const [ready, setReady] = useState(false), [saved, setSaved] = useState('Saved on this device'), [exportFormat, setExportFormat] = useState('JSON');
  const scene = useRef<SceneActions>(null), file = useRef<HTMLInputElement>(null), lastBondAtom = useRef<number | null>(null);

  const current = structure.atoms.find((a) => a.id === selected), chosen = elementBySymbol[element], notes = valenceNotes(structure);
  // "Next step" card: what the selected atom (or else the first unfinished atom) still needs.
  const guideTarget = current ?? structure.atoms.find((a) => atomGuide(structure, a.id)?.state === 'needs');
  const guide = guideTarget ? atomGuide(structure, guideTarget.id) : null;
  const moleculeName = structure.atoms.length <= 40 ? identify(structure) : null;
  const solvedList = useSolvedChallenges();
  const mission = focusChallenge ? challenges.find((c) => c.id === focusChallenge) ?? null : null;
  // Challenges only count what the person builds: a loaded preset, saved molecule, import or restored draft is skipped.
  const skipCheck = useRef(true), lastChecked = useRef<Structure | null>(null);
  useEffect(() => {
    if (!ready || lastChecked.current === structure) return;
    lastChecked.current = structure;
    const skipped = skipCheck.current; skipCheck.current = false;
    if (skipped || structure.atoms.length > 40) return;
    // Today's build counts even if that challenge was solved on an earlier day.
    const today = localDay(), daily = dailyChallenge(today);
    if (solves(daily, structure)) { markSolved(daily.id); markDailyBuild(today); setMessage(`Daily build done: ${daily.title}! Come back tomorrow for a new one.`); return; }
    const hit = challenges.find((c) => !solvedList.includes(c.id) && solves(c, structure));
    if (hit) { markSolved(hit.id); recordActivity(today); setMessage(`Challenge solved: ${hit.title}!`); }
  }, [structure, ready, solvedList]);
  function openSaved(next: Structure, name: string) { skipCheck.current = true; edit(next, `${name} opened. Undo to go back.`); setSelected(next.atoms[0]?.id ?? null); setFitKey((k) => k + 1); }
  const needle = query.toLowerCase().trim();
  const matches = elements.filter((e) => (family === 'All' || e.family === family) && (!needle || `${e.symbol} ${e.name} ${e.number}`.toLowerCase().includes(needle)));

  function edit(next: Structure, text?: string) {
    if (next === structure) return;
    setHistory((h) => ({ past: [...h.past.slice(-59), h.present], present: next, future: [] }));
    setMeasured([]); lastBondAtom.current = null;
    if (text) setMessage(text);
  }
  function undo() { setHistory((h) => h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h); setMeasured([]); lastBondAtom.current = null; }
  function redo() { setHistory((h) => h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h); setMeasured([]); lastBondAtom.current = null; }

  const restoredOnce = useRef(false);
  useEffect(() => {
    if (restoredOnce.current) return; // development double-run: the link is consumed on the first pass
    restoredOnce.current = true;
    try {
      const draft = localStorage.getItem(STORAGE);
      const restored = draft ? parseStructure(draft) : null;
      // A starter link from Home (#preset=Ethanol) opens that molecule; Undo returns to the saved work.
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const preset = builderPresets.find((p) => p.name === hash.get('preset'));
      // "Edit in Builder" from the Molecule screen (#molecule=water-h2o) opens that molecule to play with.
      const fromRef = getMoleculeReference(hash.get('molecule') ?? '');
      const fromMolecule = fromRef ? structureFromMolecule(fromRef.index) : undefined;
      const loaded = preset ? { structure: preset.structure, name: preset.name } : fromMolecule && fromRef ? { structure: fromMolecule, name: fromRef.name } : null;
      const challenge = challenges.find((c) => c.id === hash.get('challenge'));
      if (loaded) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        setHistory({ past: restored ? [restored] : [], present: loaded.structure, future: [] });
        setSelected(loaded.structure.atoms[0]?.id ?? null); setFitKey((k) => k + 1);
        setMessage(fromMolecule && !preset ? `${loaded.name} loaded. Drag atoms, add or delete, then Undo to go back.` : `${loaded.name} loaded.`);
      } else if (restored && !challenge) { setHistory({ past: [], present: restored, future: [] }); setSelected(restored.atoms[0]?.id ?? null); setFitKey((k) => k + 1); }
      // "Start today's build" from Home (#challenge=acetone) clears the workspace (Undo brings the work back)
      // and opens that challenge with its live checklist.
      if (challenge) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        setHistory({ past: restored?.atoms.length ? [restored] : [], present: emptyStructure, future: [] });
        setSelected(null); setPanel('Challenges'); setFocusChallenge(challenge.id);
        setMessage(`${challenge.title}: ${challenge.task}`);
      }
      // "Build with X" from the periodic table (#element=Fe) picks that element in the Elements panel.
      const linked = elementBySymbol[new URLSearchParams(window.location.hash.slice(1)).get('element') ?? ''];
      if (linked) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        setElement(linked.symbol); setPanel('Elements'); setMessage(`${linked.name} selected. Tap Add or Attach.`);
      }
    } catch { setMessage('Saved work could not be restored.'); }
    setReady(true);
  }, []);
  useEffect(() => { if (!ready) return; try { localStorage.setItem(STORAGE, JSON.stringify(structure)); setSaved('Saved on this device'); } catch { setSaved('Not saved · export to keep'); } }, [structure, ready]);
  useEffect(() => { if (selected !== null && !structure.atoms.some((a) => a.id === selected)) setSelected(null); }, [structure, selected]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (sheet) return;
      if ((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (e.key === 'Escape') { setTool('Select'); setMeasured([]); lastBondAtom.current = null; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && current) { e.preventDefault(); edit(removeAtom(structure, current.id), `Removed ${current.element}.`); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function chooseTool(t: Tool) { setTool(t); lastBondAtom.current = null; setMeasured([]); setMessage(toolHints[t]); }
  function pick(id: number) {
    if (tool === 'Delete') { edit(removeAtom(structure, id), 'Atom deleted.'); return; }
    if (tool === 'Measure') { setMeasured((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : ids.length === 3 ? [id] : [...ids, id]); setSelected(id); return; }
    if (tool === 'Bond') {
      const first = lastBondAtom.current;
      if (first === null) { lastBondAtom.current = id; setSelected(id); setMessage('Now tap a second atom.'); }
      else if (first !== id) { edit(connect(structure, first, id, order), `${bondOrders[order - 1].label} bond added.`); setSelected(id); }
      return;
    }
    setSelected(id);
  }
  function add(attach: boolean) {
    const next = addAtom(structure, element, attach ? current?.id ?? null : null, order);
    edit(next, `${chosen.symbol} added.`);
    if (!attach) setSelected(next.atoms.at(-1)?.id ?? null);
  }
  function loadLibrary(next: Structure, name: string) {
    skipCheck.current = true; edit(next, `${name} loaded. Undo to go back.`);
    setSelected(next.atoms[0]?.id ?? null); setFitKey((k) => k + 1); setPanel('Check');
  }
  const libraryNeedle = libraryQuery.toLowerCase().replace(/\s+/g, '');
  const libraryShown = libraryGroups
    .filter((g) => libraryGroup === 'All' || g.group === libraryGroup)
    .map((g) => ({ ...g, molecules: g.molecules.filter((m) => !libraryNeedle || [m.name, ...(molecularAliases[m.name] ?? [])].some((n) => n.toLowerCase().replace(/\s+/g, '').includes(libraryNeedle)) || formula(m.structure).toLowerCase().includes(libraryNeedle)) }))
    .filter((g) => g.molecules.length);
  async function download() {
    const content = exportFormat === 'JSON' ? JSON.stringify({ version: 1, ...structure }, null, 2) : exportFormat === 'XYZ' ? toXYZ(structure) : toMol(structure);
    const blob = new Blob([content], { type: exportFormat === 'JSON' ? 'application/json' : 'text/plain' });
    try { await saveKitFile(blob, `${formula(structure)}.${exportFormat.toLowerCase()}`); setSheet(null); }
    catch { setMessage('Export failed. Try again.'); }
  }
  async function snapshot() {
    try { await scene.current?.snapshot(); setSheet(null); }
    catch { setMessage('Could not save the image.'); }
  }

  const points = measured.map((id) => structure.atoms.find((a) => a.id === id)?.position).filter((p): p is [number, number, number] => !!p);
  let measurement = '';
  if (points.length === 2) measurement = `${Math.hypot(...points[0].map((p, i) => p - points[1][i])).toFixed(3)} Å`;
  if (points.length === 3) {
    const a = points[0].map((p, i) => p - points[1][i]), b = points[2].map((p, i) => p - points[1][i]), norm = Math.hypot(...a) * Math.hypot(...b);
    measurement = norm ? `${(Math.acos(Math.max(-1, Math.min(1, a.reduce((sum, p, i) => sum + p * b[i], 0) / norm))) * 180 / Math.PI).toFixed(1)}°` : '—';
  }
  const charge = structure.atoms.reduce((sum, a) => sum + a.charge, 0);
  const full = structure.atoms.length >= MAX_ATOMS;

  return <div className={styles.page}>
    <header className={styles.appBar}>
      <h1>Builder</h1>
      <div className={styles.appActions}>
        <button className={styles.iconButton} disabled={!history.past.length} onClick={undo} aria-label="Undo"><BuilderIcon name="undo" /></button>
        <button className={styles.iconButton} disabled={!history.future.length} onClick={redo} aria-label="Redo"><BuilderIcon name="redo" /></button>
        <button className={styles.iconButton} onClick={() => setSheet('menu')} aria-label="More options" aria-haspopup="dialog"><span className={styles.dots} aria-hidden="true">⋮</span></button>
      </div>
    </header>
    <input className={styles.srOnly} type="file" accept=".json,.xyz,.mol,.sdf,application/json,text/plain,chemical/x-xyz,chemical/x-mdl-molfile" ref={file} aria-label="Import structure"
      onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
        try { if (f.size > 1_000_000) throw new Error('File is over 1 MB.'); const next = parseAny(await f.text(), f.name, parseStructure); skipCheck.current = true; edit(next, 'Structure imported.'); setSelected(next.atoms[0]?.id ?? null); setFitKey((k) => k + 1); }
        catch (error) { setMessage(error instanceof Error ? error.message : 'Import failed.'); }
      }} />

    <section className={styles.viewport} aria-label="Molecule model">
      <BuilderScene ref={scene} fitKey={fitKey} structure={structure} selected={selected} measured={measured} representation={representation} labels={labels} rotate={rotate} moveAtoms={tool === 'Move'}
        onMove={(moves) => { edit({ ...structure, atoms: structure.atoms.map((a) => { const move = moves.find((m) => m.id === a.id); return move ? { ...a, position: move.position } : a; }) }, 'Atom moved.'); setSelected(moves[0].id); }}
        onPick={pick}
        onBond={(a, b) => { if (tool === 'Delete') edit({ ...structure, bonds: structure.bonds.filter((x) => !(x.a === a && x.b === b)) }, 'Bond deleted.'); else { setSelected(a); setPanel('Atom'); } }} />
      <div className={styles.formula}>
        <strong>{formula(structure).split(/(\d+)/).map((part, i) => /^\d+$/.test(part) ? <sub key={i}>{part}</sub> : part)}{charge !== 0 && <sup>{charge > 0 ? '+' : ''}{charge}</sup>}</strong>
        <small>{moleculeName ? `${moleculeName} · ` : ''}{structure.atoms.length} atoms · {structure.bonds.length} bonds</small>
      </div>
      {!structure.atoms.length && <p className={styles.empty}>Add an atom to start</p>}
      {tool === 'Measure' && measurement && <div className={styles.measurement}>{measurement}</div>}
      <div className="stageFabs">
        <button className="stageFab" onClick={() => scene.current?.zoom(.8)} aria-label="Zoom in"><BuilderIcon name="zoomIn" /></button>
        <button className="stageFab" onClick={() => scene.current?.zoom(1.25)} aria-label="Zoom out"><BuilderIcon name="zoomOut" /></button>
        <button className="stageFab" onClick={() => scene.current?.fit()} aria-label="Fit to screen"><BuilderIcon name="fit" /></button>
        <button className="stageFab" onClick={snapshot} disabled={!structure.atoms.length} aria-label="Save or share image"><BuilderIcon name="camera" /></button>
      </div>
    </section>

    <div className={styles.toolbar} role="group" aria-label="Tool">
      {tools.map((t) => <button key={t} aria-pressed={tool === t} onClick={() => chooseTool(t)}><BuilderIcon name={toolIcons[t]} /><span>{t}</span></button>)}
    </div>
    <p className={styles.status} role="status">{message}</p>

    <div className={styles.guide} data-state={!structure.atoms.length ? 'start' : guide?.state ?? 'complete'} aria-live="polite">
      {!structure.atoms.length ? <p><strong>Start here</strong>Choose an element below, then tap <b>Add</b>. Select the atom and use <b>Attach</b> to build outward from it.</p>
      : guideTarget && guide ? (() => {
        const sym = guideTarget.element, name = elementBySymbol[sym].name, lead = current ? sym : `${sym} (atom ${guideTarget.id})`;
        const usual = guide.usual.length > 1 ? `${guide.usual.slice(0, -1).join(', ')} or ${guide.usual.at(-1)}` : String(guide.usual[0] ?? '');
        if (guide.state === 'needs') return <>
          <p><strong>{lead} needs {guide.missing} more {guide.missing === 1 ? 'bond' : 'bonds'}</strong>
            {name} forms {usual} {usual === '1' ? 'bond' : 'bonds'} (shared electron pairs) and has {guide.sum}.
            {' '}{guide.missing === 1 ? 'Attach 1 atom, such as H.' : `Attach ${guide.missing} atoms, such as ${guide.missing} H, or use double or triple bonds.`}</p>
          <button className={styles.secondary} disabled={structure.atoms.length + guide.missing > MAX_ATOMS}
            onClick={() => { let next = structure; for (let i = 0; i < guide.missing; i++) next = addAtom(next, 'H', guideTarget.id, 1); edit(next, `${guide.missing} H added to ${sym}.`); setSelected(guideTarget.id); }}>
            <BuilderIcon name="attach" />Add {guide.missing} H to {sym}</button>
        </>;
        if (guide.state === 'over') return <p><strong>{lead} has too many bonds</strong>{name} has {guide.sum} bonds; its usual maximum is {Math.max(...guide.usual)}. Remove a bond or lower a bond order.</p>;
        if (guide.state === 'unchecked') return <p><strong>{lead}: not checked</strong>{guide.charged ? `${name} is charged, so the usual-bond check does not apply.` : `The app has no simple bond rule for ${name}. Bond it as you like.`}</p>;
        return <p><strong>{lead} is complete</strong>{name} has {guide.sum} {guide.sum === 1 ? 'bond' : 'bonds'}, which is usual for it{guide.usual.length > 1 ? ` (${usual})` : ''}.{structure.atoms.some((a) => atomGuide(structure, a.id)?.state === 'needs') ? ' Other atoms still need bonds: tap one to see.' : ''}</p>;
      })() : <p><strong>All atoms are complete</strong>Every atom has its usual number of bonds. Select an atom to check it, or attach more atoms to keep building.</p>}
    </div>

    {mission && panel !== 'Challenges' && (() => {
      const items = missionChecklist(challengeTarget(mission), structure), met = items.filter((i) => i.done).length;
      const solvedNow = solves(mission, structure);
      return <div className={styles.mission} data-done={solvedNow}>
        <span><small>{mission.id === dailyChallenge(localDay()).id ? "Today's build" : 'Mission'}</small><b>{mission.title}</b></span>
        <span className={styles.missionCount} aria-label={`${met} of ${items.length} checks met`}>{solvedNow ? '✓ Solved' : `${met}/${items.length}`}</span>
        <button className={styles.secondary} onClick={() => setPanel('Challenges')}>Checklist</button>
        <button className={styles.iconButton} onClick={() => setFocusChallenge(null)} aria-label="Hide mission"><BuilderIcon name="close" /></button>
      </div>;
    })()}

    <div className={styles.tabs} role="tablist" aria-label="Builder panels">
      {panels.map((p) => <button key={p} role="tab" aria-selected={panel === p} onClick={() => setPanel(p)}>{p}</button>)}
    </div>

    <section className={styles.panel} role="tabpanel" aria-label={panel}>
      {panel === 'Elements' && <>
        <div className={styles.searchRow}>
          <input type="search" placeholder="Search elements" aria-label="Search elements" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className={styles.iconButton} onClick={() => setSheet('periodic')} aria-label="Periodic table" aria-haspopup="dialog"><BuilderIcon name="table" /></button>
        </div>
        <div className={styles.chips} role="group" aria-label="Element family">
          {['All', ...Object.keys(familyColors)].map((f) => <button key={f} aria-pressed={family === f} onClick={() => setFamily(f)}>{f}</button>)}
        </div>
        <div className={styles.gridBox}><div className={styles.elementGrid}>
          {matches.map((e) => <button key={e.symbol} aria-label={`${e.name} (${e.symbol})`} aria-pressed={element === e.symbol} style={{ '--element-color': e.color } as CSSProperties} onClick={() => setElement(e.symbol)}>
            <small>{e.number}</small><b>{e.symbol}</b>
          </button>)}
          {!matches.length && <p className={styles.muted}>No match</p>}
        </div></div>
        <div className={styles.segmented} role="group" aria-label="Bond order">
          {bondOrders.map((b) => <button key={b.value} aria-pressed={order === b.value} onClick={() => setOrder(b.value)}><span aria-hidden="true">{b.mark}</span> {b.label}</button>)}
        </div>
        <div className={styles.addRow}>
          <button className={styles.primary} disabled={!current || full} onClick={() => add(true)}><BuilderIcon name="attach" />Attach {element}{current ? ` to ${current.element}` : ''}</button>
          <button className={styles.secondary} disabled={full} onClick={() => add(false)} aria-label={`Add ${element} as a separate atom`}><BuilderIcon name="atom" />Add</button>
        </div>
      </>}

      {panel === 'Atom' && (current ? <>
        <div className={styles.atomHead}>
          <span style={{ background: elementBySymbol[current.element].color }}>{current.element}</span>
          <div><strong>{elementBySymbol[current.element].name}</strong><small>Atom {current.id} · bond sum {bondSum(structure, current.id)}{neutralValences[current.element] ? ` (usual ${neutralValences[current.element].join('/')})` : ''}</small></div>
        </div>
        <label className={styles.field}><span>Element</span>
          <select value={current.element} onChange={(e) => edit({ ...structure, atoms: structure.atoms.map((a) => a.id === current.id ? { ...a, element: e.target.value } : a) }, 'Element changed.')}>
            {elements.map((e) => <option key={e.symbol} value={e.symbol}>{e.symbol} · {e.name}</option>)}
          </select>
        </label>
        <label className={styles.field}><span>Charge</span>
          <select value={current.charge} onChange={(e) => edit({ ...structure, atoms: structure.atoms.map((a) => a.id === current.id ? { ...a, charge: Number(e.target.value) } : a) })}>
            {Array.from({ length: 17 }, (_, i) => i - 8).map((n) => <option key={n} value={n}>{n > 0 ? '+' : ''}{n}</option>)}
          </select>
        </label>
        <div className={styles.list}>
          {structure.bonds.filter((b) => b.a === current.id || b.b === current.id).map((b) => {
            const other = structure.atoms.find((a) => a.id === (b.a === current.id ? b.b : b.a))!;
            return <div key={`${b.a}-${b.b}`} className={styles.bondRow}>
              <button className={styles.atomChip} onClick={() => setSelected(other.id)}><ElementOrb color={elementBySymbol[other.element].color} />{other.element}</button>
              <select aria-label={`Bond to ${other.element} ${other.id}`} value={b.order} onChange={(e) => edit(connect(structure, b.a, b.b, Number(e.target.value) as 1 | 2 | 3))}>
                {bondOrders.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <button className={styles.iconButton} aria-label={`Remove bond to ${other.element} ${other.id}`} onClick={() => edit({ ...structure, bonds: structure.bonds.filter((x) => x !== b) })}><BuilderIcon name="close" /></button>
            </div>;
          })}
        </div>
        <details className={styles.coordinates}>
          <summary>Position (Å)</summary>
          <div>{current.position.map((p, i) => <label key={i}>{['X', 'Y', 'Z'][i]}<input type="number" inputMode="decimal" step="0.1" min="-1000" max="1000" value={Number(p.toFixed(4))}
            onChange={(e) => { const value = e.target.valueAsNumber; if (!Number.isFinite(value) || Math.abs(value) > 1000) return; edit({ ...structure, atoms: structure.atoms.map((a) => a.id === current.id ? { ...a, position: a.position.map((v, j) => i === j ? value : v) as [number, number, number] } : a) }); }} /></label>)}</div>
        </details>
        <div className={styles.addRow}>
          <button className={styles.secondary} disabled={!structure.atoms.length || full} onClick={() => edit(fillHydrogens(structure), 'Hydrogens added.')}><BuilderIcon name="attach" />Fill H</button>
          <button className={styles.danger} onClick={() => edit(removeAtom(structure, current.id), 'Atom deleted.')}><BuilderIcon name="delete" />Delete atom</button>
        </div>
        {notes.length > 0 && <details className={styles.coordinates}><summary>Valence check · {notes.length}</summary><ul>{notes.map((note) => <li key={note}>{note}</li>)}</ul></details>}
      </> : <p className={styles.muted}>Tap an atom in the model.</p>)}

      {panel === 'Library' && <>
        <div className={styles.searchRow}>
          <input type="search" placeholder="Search: caffeine, aspirin, C2H6O…" aria-label="Search molecules" value={libraryQuery} onChange={(e) => setLibraryQuery(e.target.value)} />
        </div>
        <div className={styles.chips} role="group" aria-label="Molecule group">
          {['All', ...libraryGroups.map((g) => g.group)].map((g) => <button key={g} aria-pressed={libraryGroup === g} onClick={() => setLibraryGroup(g)}>{g}</button>)}
        </div>
        {libraryShown.map((g) => <section key={g.group} className={styles.libraryGroup} aria-label={g.group}>
          <h3 className={styles.sheetLabel}>{g.group} · {g.molecules.length}</h3>
          <div className={styles.presetGrid}>
            {g.molecules.map((m) => <button key={m.key} onClick={() => loadLibrary(m.structure, m.name)}><MoleculeThumbnail structure={m.structure} /><b>{subscript(formula(m.structure))}</b><span>{m.name}</span></button>)}
          </div>
        </section>)}
        {!libraryShown.length && <p className={styles.muted}>No molecule matches “{libraryQuery}”. Try a name or a formula such as C2H6O.</p>}
        <p className={styles.muted}>Opening a molecule from the library does not count toward challenges: build it yourself for that.</p>
      </>}

      {panel === 'Saved' && <SavedPanel structure={structure} onLoad={openSaved} />}
      {panel === 'Check' && <CheckPanel structure={structure} />}
      {panel === 'Compare' && <ComparePanel structure={structure} />}
      {panel === 'Challenges' && <ChallengesPanel structure={structure} focus={focusChallenge} onFocus={setFocusChallenge}
        onStart={() => { edit(emptyStructure, 'Empty workspace. Build your answer. Your checklist stays in Challenges.'); setSelected(null); setPanel('Elements'); }} />}
      {panel === 'Reactions' && <ReactionsPanel onLoad={openSaved} />}

      {panel === 'Atoms' && <div className={styles.list}>
        {structure.atoms.map((a) => <button key={a.id} className={styles.atomRow} aria-pressed={selected === a.id} onClick={() => pick(a.id)}>
          <ElementOrb color={elementBySymbol[a.element].color} /><b>{a.element}</b><span>{elementBySymbol[a.element].name}</span><small>{bondSum(structure, a.id)} bonds</small>
        </button>)}
        {!structure.atoms.length && <p className={styles.muted}>No atoms yet.</p>}
      </div>}
    </section>

    <AppSheet open={sheet === 'menu'} title="Options" onClose={() => setSheet(null)}><div className={styles.sheetContent}>
      <p className={styles.muted}>{saved}</p>
      <h3 className={styles.sheetLabel}>View</h3>
      <div className={styles.segmented} role="group" aria-label="Model style">
        {(['Ball & stick', 'Sticks', 'Space filling'] as Representation[]).map((r) => <button key={r} aria-pressed={representation === r} onClick={() => setRepresentation(r)}>{r}</button>)}
      </div>
      <div className={styles.switches}>
        <button role="switch" aria-checked={labels} onClick={() => setLabels(!labels)}><BuilderIcon name="labels" /><span>Atom labels</span><i aria-hidden="true" /></button>
        <button role="switch" aria-checked={rotate} onClick={() => setRotate(!rotate)}><BuilderIcon name="rotate" /><span>Auto-rotate</span><i aria-hidden="true" /></button>
      </div>
      <h3 className={styles.sheetLabel}>File</h3>
      <div className={styles.segmented} role="group" aria-label="Export format">
        {['JSON', 'MOL', 'XYZ'].map((f) => <button key={f} aria-pressed={exportFormat === f} onClick={() => setExportFormat(f)}>{f}</button>)}
      </div>
      <div className={styles.menuList}>
        <button onClick={download} disabled={!structure.atoms.length}><BuilderIcon name="export" />Export {exportFormat}</button>
        <button onClick={() => { setSheet(null); file.current?.click(); }}><BuilderIcon name="import" />Import JSON, XYZ or MOL</button>
        <button onClick={snapshot} disabled={!structure.atoms.length}><BuilderIcon name="camera" />Save image</button>
        <button onClick={() => { edit(emptyStructure, 'New workspace. Undo to go back.'); setSelected(null); setSheet(null); }}><BuilderIcon name="new" />New workspace</button>
      </div>
    </div></AppSheet>

    <AppSheet open={sheet === 'periodic'} title="Periodic table" onClose={() => setSheet(null)}><div className={styles.sheetContent}>
      <div className={styles.periodicScroll}>
        <div className={styles.periodicGrid}>
          {elements.map((e) => <button key={e.symbol} style={{ gridColumn: e.column, gridRow: e.row, '--element-color': familyColors[e.family] } as CSSProperties} aria-label={`${e.name}, ${e.number}`} aria-pressed={element === e.symbol}
            onClick={() => { setElement(e.symbol); setSheet(null); setPanel('Elements'); }}>
            <small>{e.number}</small><strong>{e.symbol}</strong>
          </button>)}
        </div>
      </div>
      <div className={styles.legend}>{Object.entries(familyColors).map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}</div>
    </div></AppSheet>
  </div>;
}
