"use client";

import { useMemo, useState } from "react";
import styles from "./help.module.css";

type Topic = { id: string; screen: string; title: string; steps: string[] };

// Written against the real UI labels. When a button or screen is renamed, update its topic here.
const topics: Topic[] = [
  { id: "daily", screen: "Home", title: "Daily challenge and streaks", steps: [
    "Each day Home shows one molecule in 3D and asks what shape it is. Pick one of the four answers.",
    "Stuck? Tap Show hint to see how many bonding domains and lone pairs the central atom has.",
    "Your first answer of the day counts. A correct answer adds a day to your streak; a wrong answer or a missed day resets it to zero. Your best streak and total correct answers are shown above the challenge.",
    "Tap Practice another (or Skip) for extra questions. Practice questions never change your streak.",
    "Explore in 3D opens the same molecule on the Molecule screen.",
  ] },
  { id: "home-search", screen: "Home", title: "Find a molecule", steps: [
    "Type in Search molecules at the top of Home. You can search by name (water), formula (H2O, no subscripts needed) or shape (bent).",
    "Tap a result to open it on the Molecule screen.",
    "Explore by shape lists every molecule with the shape you pick. Tap a shape chip, then a card.",
  ] },
  { id: "continue", screen: "Home", title: "Continue building or start from a starter", steps: [
    "The Continue building card shows the molecule you were last working on in the Builder. Tap it to pick up where you left off.",
    "Build from a starter opens the Builder with a ready-made molecule, such as ethanol or benzene, that you can then change.",
  ] },
  { id: "builder-tools", screen: "Builder", title: "Builder tools", steps: [
    "Select: tap an atom to select it. The Atom panel then shows its details.",
    "Move: drag an atom to a new position. Hydrogens attached only to that atom come with it. Dragging empty space still turns the view, and Undo reverses a move.",
    "Bond: tap two atoms to join them. The bond uses the order chosen in the Elements panel (single, double or triple).",
    "Measure: tap two atoms for the distance between them, or three atoms for the angle.",
    "Delete: tap an atom or a bond to remove it.",
    "Press Esc on a keyboard to go back to the Select tool.",
  ] },
  { id: "builder-add", screen: "Builder", title: "Add atoms and bonds", steps: [
    "Open the Elements panel. Search for an element, filter by family, or tap the table button to pick from the full periodic table.",
    "Choose single, double or triple bond.",
    "With an atom selected, tap Attach to join the new atom to it. Tap Add to place a separate atom with no bond.",
    "A workspace can hold up to 200 atoms.",
  ] },
  { id: "builder-guide", screen: "Builder", title: "The next-step guide", steps: [
    "The card under the tools tells you what the selected atom still needs. If no atom is selected, it shows the first atom that is unfinished.",
    "For example, after you add oxygen it says “O needs 2 more bonds”. Each bond is a shared pair of electrons, and oxygen usually forms 2.",
    "Tap Add 2 H to O to complete it with hydrogens, or attach other atoms yourself with a single, double or triple bond.",
    "The guide compares each atom with its usual number of bonds for neutral atoms of H, B, C, N, O, F, Si, P, S, Cl, Br and I. It does not check charged atoms or other elements, because they follow different rules.",
    "A green bar means the atom is complete. A red bar means it has more bonds than usual: remove a bond or lower a bond order.",
  ] },
  { id: "builder-atom", screen: "Builder", title: "Edit an atom", steps: [
    "Select an atom and open the Atom panel.",
    "Change its element or its charge (from −8 to +8).",
    "Each bond on the atom is listed: change its order or remove it.",
    "Under Position, type exact X, Y and Z coordinates in ångströms.",
    "Fill H adds hydrogens to every atom in the molecule that has fewer bonds than usual.",
    "If any atom has an unusual number of bonds, a Valence check list appears at the bottom of the panel. Tap it to see which atoms and what is expected.",
    "Delete atom removes it together with its bonds.",
  ] },
  { id: "builder-view", screen: "Builder", title: "Move the 3D view", steps: [
    "Drag empty space to turn the model. Pinch, or scroll with a mouse, to zoom.",
    "The zoom buttons zoom in and out, and Fit brings the whole molecule back into view.",
    "The formula at the top updates as you build and shows the number of atoms and bonds.",
    "The Atoms panel lists every atom, so you can select one that is hidden behind others.",
  ] },
  { id: "builder-undo", screen: "Builder", title: "Undo, redo and starting over", steps: [
    "Use the Undo and Redo arrows at the top of the Builder. On a keyboard, Ctrl+Z (Cmd+Z on Mac) undoes and Shift+Ctrl+Z redoes.",
    "Delete or Backspace on a keyboard removes the selected atom.",
    "To start again, open ⋮ More options and tap New workspace. You can undo this if you change your mind.",
    "The Library panel holds the starter molecules. Tapping one replaces your workspace, and Undo brings your molecule back.",
  ] },
  { id: "builder-display", screen: "Builder", title: "Display options", steps: [
    "Open ⋮ More options in the Builder.",
    "Choose Ball & stick, Sticks or Space filling.",
    "Turn Atom labels on to show element symbols, and Auto-rotate to spin the model slowly.",
  ] },
  { id: "files", screen: "Builder", title: "Save, export and import", steps: [
    "Your molecule is saved on this device automatically after every change. The options sheet shows “Saved on this device”.",
    "To share a molecule, open ⋮ More options and export it as JSON, MOL or XYZ. MOL and XYZ files open in most chemistry software. On Android the share sheet lets you send the file to an app or save it.",
    "Import JSON loads a molecule exported from this app (up to 1 MB).",
    "Save image saves a picture of the current 3D view.",
  ] },
  { id: "molecule", screen: "Molecule", title: "Explore a molecule", steps: [
    "Tap the molecule name at the top (Change ▾) to choose from all molecules and a few crystal solids.",
    "Drag to turn the model and pinch to zoom.",
    "Below the model you can read the shape, bond angle, bond length and number of lone pairs.",
    "Tap an atom, or one of the colour chips under the model, to read about that element.",
    "Show more explains why the molecule has its shape, its Lewis structure, its polarity and where it is found in real life.",
    "Edit in Builder copies the molecule into the Builder so you can change it.",
    "Reset goes back to the first molecule and the starting view.",
  ] },
  { id: "table", screen: "Periodic table", title: "Use the periodic table", steps: [
    "Search by name, symbol or atomic number, then tap a result.",
    "Tap a family chip, such as Halogen, to highlight that family. Tap All to clear it.",
    "Tap any element for its atomic number, family, period, group, block, valence electrons and usual number of bonds.",
    "The element sheet lists the app’s molecules that contain it. Tap one to open it in 3D.",
    "Build with … opens the Builder with that element ready to add.",
    "Full screen shows the whole table. On a phone held upright it turns sideways to fit. Tap an element to preview it, then Details for more.",
  ] },
  { id: "offline", screen: "General", title: "Offline use and privacy", steps: [
    "Everything is part of the app, so it works without an internet connection.",
    "There is no account. Your molecule and challenge results stay on this device and are never sent anywhere.",
    "Uninstalling the app, or clearing its storage in Android settings, deletes your saved work. Export any molecule you want to keep first.",
    "Read the full privacy policy from the ⓘ About button on Home.",
  ] },
  { id: "back", screen: "General", title: "Getting around", steps: [
    "Use the tabs at the bottom to switch between Home, Builder, Molecule and Periodic table.",
    "Android’s Back gesture closes an open sheet first, then goes back a screen.",
  ] },
];

const normalise = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[₀-₉]/g, (d) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(d)));

function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>;
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{text.split(pattern).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)}</>;
}

export function HelpGuide() {
  const [query, setQuery] = useState("");
  const words = useMemo(() => normalise(query).split(/\s+/).filter((w) => w.length > 1), [query]);
  // Every word must appear somewhere in the topic, so "export xyz" narrows rather than widens.
  const visible = words.length
    ? topics.filter((t) => { const haystack = normalise([t.screen, t.title, ...t.steps].join(" ")); return words.every((w) => haystack.includes(w)); })
    : topics;
  const screens = [...new Set(visible.map((t) => t.screen))];

  return <>
    <label className={styles.search}>
      <span className={styles.srOnly}>Search help</span>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6" /></svg>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help, e.g. export, bond, streak" enterKeyHint="search" />
    </label>
    {words.length > 0 && <p className={styles.count} role="status">{visible.length ? `${visible.length} topic${visible.length === 1 ? "" : "s"} found` : ""}</p>}

    {!visible.length && <div className={styles.empty}>
      <p>No help topic matches “{query}”.</p>
      <button type="button" onClick={() => setQuery("")}>Show all topics</button>
    </div>}

    {screens.map((screen) => <section key={screen} className={styles.group}>
      <h2 className={styles.groupTitle}>{screen}</h2>
      {visible.filter((t) => t.screen === screen).map((t) => (
        // Searching opens the matches; the key change lets a cleared search fold them again.
        <details key={`${t.id}-${words.length > 0}`} className={styles.topic} open={words.length > 0}>
          <summary><span><Highlight text={t.title} words={words} /></span></summary>
          <ul className={styles.steps}>{t.steps.map((step) => <li key={step}><Highlight text={step} words={words} /></li>)}</ul>
        </details>
      ))}
    </section>)}
  </>;
}
