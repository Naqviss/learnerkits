"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { librarySubjects, searchSimulations, simulationsFor } from "@/lib/app/library";
import { simulationCountLabel } from "@/lib/subjects/catalog";
import { completedMissions, useAllMeasurements, useAllMissions } from "@/lib/app/notebook";
import { useRecent } from "@/lib/app/userState";
import { AboutButton } from "./AboutButton";
import { AccountCard } from "./AccountCard";
import { AppIcon } from "./AppIcon";
import { simulationHref } from "./SimulationList";
import styles from "./app.module.css";

const worlds = [
  { name: "Earth", title: "Earth’s seasons", description: "Tilt Earth’s axis and explore how sunlight changes through the year.", slug: "earth-seasons-tilt", texture: "earth-day.jpg" },
  { name: "Moon", title: "Phases of the Moon", description: "Move the Moon along its orbit and see the phase from Earth.", slug: "moon-phases-3d", texture: "moon.jpg" },
  { name: "Mars", title: "Land on Mars", description: "Control your descent through the Martian atmosphere and touch down safely.", slug: "mars-landing-challenge", texture: "planet-mars.jpg" },
];

export function AppHome({ locale }: { locale: string }) {
  const [worldIndex, setWorldIndex] = useState(0);
  const world = worlds[worldIndex];
  const [query, setQuery] = useState("");
  const recent = useRecent();
  const allMissions = useAllMissions(), allMeasurements = useAllMeasurements();
  const missionsDone = Object.values(allMissions).reduce((sum, progress) => sum + completedMissions(progress), 0);
  const trials = Object.values(allMeasurements).reduce((sum, list) => sum + list.length, 0);
  const last = simulationsFor(recent)[0];
    const found = useMemo(() => query.trim() ? searchSimulations(query).slice(0, 6) : [], [query]);

  return <div className={styles.home}>
    <header className={styles.homeHead}>
      <h1><img src="/learnerkits-mark.svg" width="44" height="44" alt="" />LearnerKits</h1>
      <AboutButton locale={locale} />
    </header>
    <p className={styles.tagline}>{simulationCountLabel()} simulations · {librarySubjects.length} subjects · works offline</p>

    <AccountCard />

    {(missionsDone > 0 || trials > 0) && <p className={styles.stats} aria-label="Your notebook">
      <span><b>{missionsDone}</b> {missionsDone === 1 ? "mission" : "missions"} done</span>
      <span><b>{trials}</b> {trials === 1 ? "trial" : "trials"} saved</span>
    </p>}

    <div className={styles.lookup}>
      <label className={styles.search}>
        <span className={styles.srOnly}>Search simulations</span>
        <AppIcon name="search" size={20} />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search simulations" enterKeyHint="search" />
      </label>
      {query.trim() && <ul className={styles.results}>
        {found.map((sim) => <li key={sim.slug} className={`subject-${sim.subject}`}><Link href={simulationHref(locale, sim.slug)}><b>{sim.title}</b><small>{sim.subjectName} · {sim.kind}</small></Link></li>)}
        {!found.length && <li className={styles.noResult}>No simulation matches “{query}”.</li>}
      </ul>}
    </div>

    <section className={styles.exhibit} aria-label="Featured simulations">
      <div className={styles.planetFrame} aria-hidden="true">
        <div className={styles.orbit} />
        <div key={world.name} className={styles.planet} style={{ backgroundImage: `url(/textures/${world.texture})` }} />
      </div>
      <div className={styles.exhibitContent}>
        <div className={styles.worlds} role="group" aria-label="Choose a world">
          {worlds.map((item, index) => <button key={item.name} type="button" aria-pressed={index === worldIndex} onClick={() => setWorldIndex(index)}>{item.name}</button>)}
        </div>
        <div key={world.slug} className={styles.exhibitCopy} aria-live="polite">
          <h2>{world.title}</h2><p>{world.description}</p>
        </div>
        <Link className={styles.launch} href={simulationHref(locale, world.slug)}>Open simulation <AppIcon name="arrow" size={18} /></Link>
      </div>
    </section>

    {last && <Link className={`${styles.feature} subject-${last.subject}`} href={simulationHref(locale, last.slug)}>
      <span className={styles.featureIcon}><AppIcon name="clock" /></span>
      <span className={styles.featureText}><small>Continue</small><strong>{last.title}</strong><em>{last.subjectName}</em></span>
      <AppIcon name="arrow" size={20} />
    </Link>}


    <section className={styles.block} aria-labelledby="subjects-title">
      <div className={styles.blockHead}><h2 id="subjects-title">Browse by subject</h2><Link href={`/${locale}/simulations/`}>See all</Link></div>
      <div className={styles.subjectGrid}>
        {librarySubjects.map((subject) => <Link key={subject.slug} href={`/${locale}/simulations/#${subject.slug}`} className={`${styles.subjectCard} subject-${subject.slug}`}>
          <i className={styles.subjectIcon}><AppIcon name={subject.slug} /></i><strong>{subject.name.split(" & ")[0].replace(" Science", "")}</strong>
        </Link>)}
      </div>
    </section>

  </div>;
}
