"use client";

import { useState } from "react";
import type { Structure } from "@/lib/simulations/chemistry/builder";
import { challenges, libraryGroups } from "@/lib/simulations/chemistry/kit";
import { reactions } from "@/lib/simulations/chemistry/kit";
import { ChallengesPanel, CheckPanel, ComparePanel, LibraryPanel, ReactionsPanel, SavedPanel } from "./KitPanels";
import kit from "./kit.module.css";

const tabs = ["Library", "Check", "Challenges", "Reactions", "Compare", "Saved"] as const;
type Tab = (typeof tabs)[number];

/** Learning panels under the workspace: the molecule library, a bond check, challenges, reactions, comparison and saved molecules. */
export function KitLearn({ structure, onLoad, onStartChallenge }: { structure: Structure; onLoad: (s: Structure, name: string) => void; onStartChallenge: () => void }) {
  const [tab, setTab] = useState<Tab>("Library");
  const [focus, setFocus] = useState<string | null>(null);
  const molecules = libraryGroups.reduce((n, g) => n + g.molecules.length, 0);
  return <section className={kit.learn} aria-labelledby="kit-learn-heading">
    <h2 id="kit-learn-heading">Library, challenges and reactions</h2>
    <p className={kit.learnIntro}>{molecules} molecules to open, {challenges.length} challenges to build and {reactions.length} reactions to balance. Your progress is kept on this device.</p>
    <div className={kit.learnTabs} role="tablist" aria-label="Learning panels">
      {tabs.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
    </div>
    {tab === "Library" && <LibraryPanel onLoad={onLoad} />}
    {tab === "Check" && <CheckPanel structure={structure} />}
    {tab === "Challenges" && <ChallengesPanel structure={structure} focus={focus} onFocus={setFocus} onStart={onStartChallenge} />}
    {tab === "Reactions" && <ReactionsPanel onLoad={onLoad} />}
    {tab === "Compare" && <ComparePanel structure={structure} />}
    {tab === "Saved" && <SavedPanel structure={structure} onLoad={onLoad} />}
  </section>;
}
