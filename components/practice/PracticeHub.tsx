"use client";

import { useEffect, useState } from "react";
import { BalanceGame } from "./BalanceGame";
import { ExamPractice } from "./ExamPractice";
import { Flashcards } from "./Flashcards";
import { MassCalculator } from "./MassCalculator";
import styles from "./practice.module.css";

const tabs = [
  { id: "flashcards", label: "Flashcards" },
  { id: "test", label: "Test" },
  { id: "balance", label: "Balance" },
  { id: "mass", label: "Molar mass" },
] as const;
type Tab = (typeof tabs)[number]["id"];

/** Practice screen. The tab lives in the address (#balance), so Home can link straight to one. */
export function PracticeHub() {
  const [tab, setTab] = useState<Tab>("flashcards");
  useEffect(() => {
    const read = () => { const hash = window.location.hash.slice(1); const found = tabs.find((t) => t.id === hash); if (found) setTab(found.id); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function choose(next: Tab) {
    setTab(next);
    history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}#${next}`);
  }
  return <div className={styles.page}>
    <header className={styles.appBar}><h1>Practice</h1></header>
    <div className={styles.tabs} role="tablist" aria-label="Practice">
      {tabs.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => choose(t.id)}>{t.label}</button>)}
    </div>
    <div role="tabpanel" aria-label={tabs.find((t) => t.id === tab)!.label} className={styles.page}>
      {tab === "flashcards" && <Flashcards />}
      {tab === "test" && <ExamPractice />}
      {tab === "balance" && <BalanceGame />}
      {tab === "mass" && <MassCalculator />}
    </div>
  </div>;
}
