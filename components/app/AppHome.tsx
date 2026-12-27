"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { librarySubjects, searchSimulations, simulationsFor } from "@/lib/app/library";
import { notebookStreak, completedMissions, useAllMeasurements, useAllMissions } from "@/lib/app/notebook";
import { rememberSearch, useSearchHistory, useRecent } from "@/lib/app/userState";
import { StreakButton } from "@/components/streak/StreakCards";
import { AccountCard } from "./AccountCard";
import { AppIcon } from "./AppIcon";
import { SubjectIcon } from "./SubjectIcon";
import { simulationHref } from "./SimulationList";
import styles from "./app.module.css";
import home from "./home.module.css";
import { FeaturedLabs } from "./FeaturedLabs";

export function AppHome({ locale }: { locale: string }) {
  const [query, setQuery] = useState("");
  const recent = useRecent();
  const allMissions = useAllMissions(), allMeasurements = useAllMeasurements();
  const missionsDone = Object.values(allMissions).reduce((sum, progress) => sum + completedMissions(progress), 0);
  const trials = Object.values(allMeasurements).reduce((sum, list) => sum + list.length, 0);
  const opened = simulationsFor(recent).slice(0, 5);
  const searches = useSearchHistory();
  const streak = notebookStreak(allMissions, allMeasurements);
  const found = useMemo(() => query.trim() ? searchSimulations(query).slice(0, 6) : [], [query]);

  return <div className={home.dashboard}>
    <header className={styles.homeHead}>
      <h1><img src="/learnerkits-mark.svg" width="44" height="44" alt="" />LearnerKits</h1>
      <StreakButton locale={locale} />
    </header>
    <p className={`${styles.tagline} ${home.summary}`}>{librarySubjects.length} subjects · works offline</p>

    <div className={`${styles.lookup} ${home.lookup}`}>
      <label className={styles.search}>
        <span className={styles.srOnly}>Search simulations</span>
        <AppIcon name="search" size={20} />
        <input type="search" maxLength={160} onKeyDown={event => { if (event.key === "Enter") rememberSearch(query); }} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search simulations" enterKeyHint="search" />
      </label>
      {!query.trim() && searches.length > 0 && <div className={styles.searchHistory}><span>Recent searches</span>{searches.map(term => <button key={term} onClick={() => setQuery(term)}>{term}</button>)}</div>}
      {query.trim() && <ul className={styles.results}>
        {found.map((sim) => <li key={sim.slug} className={`subject-${sim.subject}`}><Link onClick={() => rememberSearch(query)} href={simulationHref(locale, sim.slug)}><b>{sim.title}</b><small>{sim.subjectName} · {sim.kind}</small></Link></li>)}
        {!found.length && <li className={styles.noResult}>No simulation matches “{query}”.</li>}
      </ul>}
    </div>

    <FeaturedLabs locale={locale} />

    {opened.length > 0 && <section className={styles.block}><h2>Recently opened</h2><div className={styles.recents}>{opened.map(last => <Link key={last.slug} className={`${styles.feature} subject-${last.subject}`} href={simulationHref(locale, last.slug)}>
      <span className={styles.featureIcon}><AppIcon name="clock" /></span>
      <span className={styles.featureText}><strong>{last.title}</strong><em>{last.subjectName}</em></span>
      <AppIcon name="arrow" size={20} />
    </Link>)}</div></section>}

    <section className={styles.block} aria-labelledby="subjects-title">
      <div className={styles.blockHead}><h2 id="subjects-title">Browse by subject</h2><Link href={`/${locale}/simulations/`}>See all</Link></div>
      <div className={home.subjects}>
        {librarySubjects.map((subject) => <Link key={subject.slug} href={`/${locale}/simulations/#${subject.slug}`} className={`${home.subjectCard} subject-${subject.slug}`}>
          <i className={home.subjectArt}><SubjectIcon subject={subject.slug} size={36} /></i><span><strong>{subject.name.split(" & ")[0].replace(" Science", "")}</strong></span>
        </Link>)}
      </div>
    </section>

    <AccountCard />

    {(missionsDone > 0 || trials > 0) && <p className={styles.stats} aria-label="Your notebook">
      <span><b>{streak}</b> day notebook streak</span>
      <span><b>{missionsDone}</b> {missionsDone === 1 ? "mission" : "missions"} done</span>
      <span><b>{trials}</b> {trials === 1 ? "trial" : "trials"} saved</span>
    </p>}

  </div>;
}
