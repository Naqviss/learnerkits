"use client";

import { useMemo, useState } from "react";
import styles from "./help.module.css";

type Topic = { id: string; screen: string; title: string; steps: string[] };

// Written against the real UI labels. When a button or screen is renamed, update its topic here.
const topics: Topic[] = [
  { id: "start", screen: "Getting started", title: "What LearnerKits is", steps: [
    "LearnerKits is a collection of interactive science simulations for space, physics, geography, environmental science, chemistry and mathematics.",
    "Everything is part of the app, so it works without an internet connection and needs no account. Sign in (optional) to keep your missions and measurements in your account.",
    "Open a simulation, change its controls and watch what happens. Try one change at a time so you can tell what caused each result.",
  ] },
  { id: "tabs", screen: "Getting started", title: "Getting around", steps: [
    "Use the tabs at the bottom: Home, Library, Favourites and Help.",
    "Android’s Back gesture closes an open sheet first, then goes back one screen. On the first screen it sends the app to the background.",
  ] },
  { id: "home", screen: "Home", title: "Using the Home screen", steps: [
    "Type in Search simulations to find a simulation by name, subject or idea. Tap a result to open it.",
    "Recently opened lists your last five simulations. Tap a recent search to run it again.",
    "Try today suggests one simulation, and it changes each day.",
    "Subjects shows how many simulations each subject has. Tap one to see only that subject in the Library.",
    "Your favourites appears once you have saved a simulation.",
  ] },
  { id: "library", screen: "Library", title: "Find a simulation in the Library", steps: [
    "The Library lists every simulation. Each card shows its subject, type, short description, how long it takes and its level.",
    "Tap a subject chip, such as Physics, to narrow the list. Tap All to see everything again. The chips scroll sideways.",
    "Type in Search simulations to filter by any word. Every word you type has to match, so “wave frequency” narrows the list.",
    "If nothing matches, tap Show all to clear the search and the subject.",
    "The Periodic table card appears at the top of the list for All and Chemistry.",
  ] },
  { id: "favourites", screen: "Favourites", title: "Save favourites", steps: [
    "Tap the heart on a card, or the heart in a simulation’s top bar, to save it. Tap it again to remove it.",
    "The Favourites tab lists your saved simulations. Simulations you opened recently, and have not saved, appear underneath under Recently opened.",
    "Favourites and recents are stored only on this device.",
  ] },
  { id: "sim", screen: "Inside a simulation", title: "The simulation screen", steps: [
    "The top bar has Back, the simulation’s name, a heart to save it, and an info button.",
    "Tap the info button to see what the simulation teaches, its type, level, time and the main ideas.",
    "Each simulation has its own controls below: sliders, buttons and choices. Change a control and the model and its readings update straight away.",
    "Scroll down inside a simulation for extra panels, such as questions or measurements, where it has them.",
  ] },
  { id: "missions", screen: "Inside a simulation", title: "Missions", steps: [
    "Scroll below any simulation to find Missions and Measurements. Tap a tab to switch between them.",
    "Each simulation has three missions: Predict the outcome, Run a controlled comparison, and Explain from evidence.",
    "Write your answer in the box and tick Mark as complete when you are happy with it. The tab shows how many of the three you have finished, such as 1/3.",
    "Your answers save as you type. Finished missions also show on the simulation’s card in the Library, and Home counts them.",
    "Some lab simulations give their own wording for each mission, with a goal at the top.",
  ] },
  { id: "measurements", screen: "Inside a simulation", title: "Measurements notebook", steps: [
    "Open the Measurements tab under a simulation to keep a notebook of your experiments.",
    "Give the trial a name, write down the conditions you used (the control values), and record what you measured or noticed. Tap Save trial.",
    "Saved trials are listed newest first with the date. Tap Delete on a trial to remove it.",
    "Export notebook (.txt) includes all mission responses and trials for one simulation. Export CSV saves all of a simulation’s trials as a spreadsheet file you can share or open elsewhere.",
    "Some lab simulations add a How to measure box with the method and a warning about common mistakes.",
  ] },
  { id: "3d", screen: "Inside a simulation", title: "3D models", steps: [
    "Drag to turn a 3D model and pinch with two fingers to zoom.",
    "Where there are zoom or fit buttons, use them to bring the whole model back into view.",
    "If a 3D scene is slow on your phone, close other apps and reopen the simulation.",
  ] },
  { id: "builder-tools", screen: "Molecule Builder", title: "Builder tools", steps: [
    "Find it in the Library under Chemistry: Molecule Builder 3D.",
    "Select: tap an atom to select it. The Atom panel then shows its details.",
    "Move: drag an atom to a new position. Hydrogens attached only to that atom come with it. Dragging empty space still turns the view, and Undo reverses a move.",
    "Bond: tap two atoms to join them. The bond uses the order chosen in the Elements panel (single, double or triple).",
    "Measure: tap two atoms for the distance between them, or three atoms for the angle.",
    "Delete: tap an atom or a bond to remove it.",
  ] },
  { id: "builder-add", screen: "Molecule Builder", title: "Add atoms and bonds", steps: [
    "Open the Elements panel. Search for an element, filter by family, or tap the table button to pick from the full periodic table.",
    "Choose single, double or triple bond.",
    "With an atom selected, tap Attach to join the new atom to it. Tap Add to place a separate atom with no bond.",
    "A workspace can hold up to 200 atoms.",
  ] },
  { id: "builder-guide", screen: "Molecule Builder", title: "The next-step guide", steps: [
    "The card under the tools tells you what the selected atom still needs. If no atom is selected, it shows the first atom that is unfinished.",
    "For example, after you add oxygen it says “O needs 2 more bonds”. Each bond is a shared pair of electrons, and oxygen usually forms 2.",
    "Tap Add 2 H to O to complete it with hydrogens, or attach other atoms yourself with a single, double or triple bond.",
    "The guide compares each atom with its usual number of bonds for neutral atoms of H, B, C, N, O, F, Si, P, S, Cl, Br and I. It does not check charged atoms or other elements, because they follow different rules.",
    "A green bar means the atom is complete. A red bar means it has more bonds than usual: remove a bond or lower a bond order.",
  ] },
  { id: "builder-atom", screen: "Molecule Builder", title: "Edit an atom", steps: [
    "Select an atom and open the Atom panel.",
    "Change its element or its charge (from −8 to +8).",
    "Each bond on the atom is listed: change its order or remove it.",
    "Under Position, type exact X, Y and Z coordinates in ångströms.",
    "Fill H adds hydrogens to every atom in the molecule that has fewer bonds than usual.",
    "Delete atom removes it together with its bonds.",
  ] },
  { id: "builder-files", screen: "Molecule Builder", title: "Undo, save and export", steps: [
    "Use the Undo and Redo arrows at the top of the Builder. On a keyboard, Ctrl+Z (Cmd+Z on Mac) undoes and Shift+Ctrl+Z redoes.",
    "Your molecule is saved on this device automatically after every change.",
    "Open ⋮ More options to choose Ball & stick, Sticks or Space filling, to turn Atom labels and Auto-rotate on or off, and to start a New workspace.",
    "To share a molecule, export it as JSON, MOL or XYZ from the same sheet. On Android the share sheet lets you send the file to an app or save it. Import JSON loads a file exported from this app (up to 1 MB). Save image saves a picture of the 3D view.",
  ] },
  { id: "molecule", screen: "Molecule view", title: "Explore a molecule's shape", steps: [
    "Find it in the Library under Chemistry: Molecular Geometry 3D.",
    "Tap the molecule name at the top (Change ▾) to choose from all molecules and a few crystal solids.",
    "Drag to turn the model and pinch to zoom. The coloured chips above the model show each element; tap one to read about that element.",
    "Below the model you can read the shape, bond angle, bond length and number of lone pairs.",
    "Show more explains why the molecule has its shape, its Lewis structure and its polarity. Edit in Builder copies the molecule into the Builder so you can change it.",
  ] },
  { id: "table", screen: "Periodic table", title: "Use the periodic table", steps: [
    "Open the Periodic table card at the top of the Library.",
    "Search by name, symbol or atomic number, then tap a result.",
    "Tap a family chip, such as Halogen, to highlight that family. Tap All to clear it.",
    "Tap any element for its atomic number, family, period, group, block and usual number of bonds. The sheet lists the app’s molecules that contain it.",
    "Build with … opens the Molecule Builder with that element ready to add.",
    "Full screen shows the whole table. Tap an element to preview it, then Details for more.",
  ] },
  { id: "offline", screen: "Your data", title: "Offline use and privacy", steps: [
    "You do not need an account, and nothing is sent to us unless you sign in. Your favourites, recent simulations, settings and any molecule you build stay on this device.",
    "Sign in with Google on Home (the card under the title) to save your mission answers and measurement trials to your account. It is the same account as the LearnerKits website, so what you save on desktop appears here and the other way round. Signing out removes the notebook from this phone but keeps it in your account.",
    "Uninstalling the app, or clearing its storage in Android settings, deletes them. Export a molecule from the Builder first if you want to keep it.",
    "Read the full privacy policy from More › About in the bottom bar.",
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
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help, e.g. favourite, export, bond" enterKeyHint="search" />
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
