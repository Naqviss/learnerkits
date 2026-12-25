"use client";

import { useMemo, useState } from "react";
import styles from "./help.module.css";

type Topic = { id: string; screen: string; title: string; steps: string[] };

// Written against the real UI labels. When a button or screen is renamed, update its topic here.
const topics: Topic[] = [
  { id: "daily", screen: "Home", title: "Daily challenge and streaks", steps: [
    "Each day Home shows one molecule in 3D and asks what shape it is. Pick one of the four answers.",
    "Stuck? Tap Show hint to see how many bonding domains and lone pairs the central atom has.",
    "Your first answer of the day counts toward the Shape spotter badge, right or wrong.",
    "Tap Practice another (or Skip) for extra questions.",
    "Explore in 3D opens the same molecule on the Molecule screen.",
  ] },
  { id: "goals", screen: "Home", title: "Today's goals, streak and badges", steps: [
    "The ring at the top of Home counts today's three goals: the daily shape question, the daily build and one practice session (flashcards, a practice test or a balanced equation).",
    "Your day streak grows each day you do any of these, or solve a Builder challenge. Miss a whole day and it starts again; your best streak is kept.",
    "Tap Badges to see every badge and how close you are to the next one.",
  ] },
  { id: "daily-build", screen: "Home", title: "Daily build", steps: [
    "Each day everyone gets the same molecule to build. Tap Start today's build: the Builder opens with an empty workspace (Undo brings your previous work back) and a checklist.",
    "The checklist shows how many atoms of each element and how many double or triple bonds you need, and whether every atom has its usual bonds. It never shows where the atoms go.",
    "When your build matches, the daily build is marked done. Building the same molecule again later still counts for today.",
  ] },
  { id: "motd", screen: "Home", title: "Molecule of the day", steps: [
    "A different real molecule every day with a short fact about it. Read more shows the rest.",
    "Share sends the fact and a link to the molecule to any app on your phone. See in 3D opens it on the Molecule screen.",
  ] },
  { id: "reminder", screen: "Home", title: "Daily reminder", steps: [
    "Turn on Daily reminder (Android app) to get one notification a day naming that day's build. Choose the time under it.",
    "Android asks for permission the first time. If you said no, turn notifications on in Android Settings › Apps › Molecule Kit › Notifications.",
    "Reminders are scheduled on the phone itself. Nothing is sent to a server.",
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
    "Select: tap an atom to select it. The Atoms tab then opens that atom's details.",
    "Move: drag an atom to a new position. Hydrogens attached only to that atom come with it. Dragging empty space still turns the view, and Undo reverses a move.",
    "Bond: tap two atoms to join them. The bond uses the order chosen on the Build tab (single, double or triple).",
    "Measure: tap two atoms for the distance between them, or three atoms for the angle.",
    "Delete: tap an atom or a bond to remove it.",
    "Press Esc on a keyboard to go back to the Select tool.",
  ] },
  { id: "builder-add", screen: "Builder", title: "Add atoms and bonds", steps: [
    "Open the Build tab. Search for an element, filter by family, or tap the table button to pick from the full periodic table.",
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
    "Open the Atoms tab and tap the atom.",
    "Change its element or its charge (from −8 to +8).",
    "Each bond on the atom is listed: change its order or remove it.",
    "Under Position, type exact X, Y and Z coordinates in ångströms.",
    "Fill H adds hydrogens to every atom in the molecule that has fewer bonds than usual.",
    "If any atom has an unusual number of bonds, a Valence check list appears at the bottom of the Atoms tab. Tap it to see which atoms and what is expected.",
    "Delete atom removes it together with its bonds.",
  ] },
  { id: "builder-view", screen: "Builder", title: "Move the 3D view", steps: [
    "Drag empty space to turn the model. Pinch, or scroll with a mouse, to zoom.",
    "The zoom buttons zoom in and out, and Fit brings the whole molecule back into view.",
    "The formula at the top updates as you build and shows the number of atoms and bonds.",
    "The Atoms tab lists every atom with its bond status, so you can select one that is hidden behind others. The selected atom opens its editor right in the list.",
  ] },
  { id: "builder-undo", screen: "Builder", title: "Undo, redo and starting over", steps: [
    "Use the Undo and Redo arrows at the top of the Builder. On a keyboard, Ctrl+Z (Cmd+Z on Mac) undoes and Shift+Ctrl+Z redoes.",
    "Delete or Backspace on a keyboard removes the selected atom.",
    "To start again, open ⋮ More options and tap New workspace. You can undo this if you change your mind.",
    "To start from a ready-made molecule, find it on the Molecule tab, open it, then tap Edit in Builder. Undo brings your earlier work back.",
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
    "The Molecule tab is the library: tap any molecule to open its 3D structure. Tap the name at the top (All molecules) to go back to the list.",
    "Drag to turn the model and pinch to zoom.",
    "Below the model you can read the shape, bond angle, bond length and number of lone pairs.",
    "Tap an atom, or one of the colour chips under the model, to read about that element.",
    "Show more explains why the molecule has its shape, its Lewis structure, its polarity and where it is found in real life.",
    "Edit in Builder copies the molecule into the Builder so you can change it.",
    "Reset returns the model to its starting view.",
  ] },
  { id: "missions", screen: "Builder", title: "Missions and challenges", steps: [
    "The Learn tab (Challenges) lists more than 250 molecules to build, grouped from starter molecules and alkanes to rings, acids, amino acids and sulfur and phosphorus compounds.",
    "Next mission is the first one you have not solved. Tap Start this mission to clear the workspace and keep its checklist on screen while you build.",
    "The checklist ticks off each element, the double and triple bonds, every atom's usual number of bonds and a single connected molecule.",
    "Show hint gives a tip and a picture of the finished molecule.",
  ] },
  { id: "library", screen: "Molecule", title: "Molecule library, compare and reactions", steps: [
    "The Molecule tab lists every molecule with a picture of its structure. Search by name or formula, for example caffeine, aspirin or C3H8.",
    "Use the chips under the search box to see one kind at a time, such as alkanes, rings, medicines, amino acids, vitamins or crystals.",
    "Tap a molecule to open its 3D structure. Drag to turn it, tap an atom to read about its element, and tap Show more for facts.",
    "Tap Edit in Builder to change the molecule. Opened molecules do not count toward challenges: build them yourself for that.",
    "The Compare tab, next to Library, puts two molecules side by side: formula, molar mass, atoms and bonds, with the differences highlighted.",
    "The Reactions tab plays more than 100 reactions as an animation. The table underneath shows that every atom before is still there after.",
  ] },
  { id: "flashcards", screen: "Practice", title: "Flashcards", steps: [
    "Choose a deck: element symbols, common ions, usual number of bonds, or molecule shapes.",
    "Say the answer, tap to check, then mark I knew it or Again. Be honest: missed cards come back tomorrow and stay in today's session until you get them.",
    "Cards you know come back after 1, 3, 7, 14 and then 30 days. A card is mastered once it reaches the fourth step.",
  ] },
  { id: "test", screen: "Practice", title: "Practice tests", steps: [
    "Pick topics (elements, ions, bonding, VSEPR shapes, bond angles, polarity, hybridization, molar mass, formulas, compound families, states of matter, the periodic table and balancing) and 10, 20 or 30 questions. More than 1,200 different questions are available.",
    "Turn on Timed for 30 seconds a question. When time runs out, questions you did not reach count as wrong.",
    "Every answer comes with a short explanation. Questions you miss go to My mistakes; answer one correctly in a review and it leaves the list.",
    "Score history shows your last 20 tests.",
  ] },
  { id: "balance", screen: "Practice", title: "Balance equations", steps: [
    "Use + and − to change the number in front of each molecule. The table shows how many of each atom are on each side.",
    "Tap Check. An equation counts when every atom matches and the numbers are in lowest terms.",
    "Hint fills in one correct number. Next equation goes to one you have not balanced yet.",
  ] },
  { id: "mass", screen: "Practice", title: "Molar mass calculator", steps: [
    "Type any formula, such as Ca(OH)2 or CuSO4·5H2O. Start each element with a capital letter.",
    "You get the molar mass, how many of each atom there are, and the percent by mass of each element.",
  ] },
  { id: "compare", screen: "Elements", title: "Compare two elements", steps: [
    "Open the Elements screen and tap the Compare tab. Choose two elements, or tap Swap and Clear to change them.",
    "Switch to Group vs group to compare two columns of the table, for example Group 1 against Group 17, with a one-line takeaway.",
    "You can also tap any element in the Table and choose Compare with another element: the first one fills First, the next fills Second.",
    "Values that differ between the two elements are shown in bold: atomic mass, family, period, group, block, valence electrons, usual bonds and how many app molecules contain each.",
  ] },
  { id: "table", screen: "Elements", title: "Use the periodic table", steps: [
    "The Elements screen has three tabs: Table, Compare and Quiz.",
    "Search by name, symbol or atomic number, then tap a result.",
    "Tap a family chip, such as Halogen, to highlight that family. Tap All to clear it.",
    "Tap any element for its atomic number, family, period, group, block, valence electrons and usual number of bonds.",
    "The element sheet lists the app’s molecules that contain it. Tap one to open it in 3D.",
    "Build with … opens the Builder with that element ready to add.",
    "Full screen shows the whole table. On a phone held upright it turns sideways to fit. Tap an element to preview it, then Details for more.",
  ] },
  { id: "offline", screen: "General", title: "Offline use and privacy", steps: [
    "Everything is part of the app, so it works without an internet connection. Only the ads need one.",
    "There is no account. Your molecules, challenge results, streak, flashcards and test scores stay on this device and are never sent to us.",
    "The app shows ads, chosen for children and not personalised. Tap ⓘ About, then Remove ads, to pay once through Google Play and hide them for good.",
    "Uninstalling the app, or clearing its storage in Android settings, deletes your saved work. Export any molecule you want to keep first.",
    "Read the full privacy policy from the ⓘ About button on Home.",
  ] },
  { id: "back", screen: "General", title: "Getting around", steps: [
    "Use the tabs at the bottom to switch between Home, Builder, Molecule, Practice and Elements (the periodic table).",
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
