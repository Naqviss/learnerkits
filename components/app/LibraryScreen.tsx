"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { librarySimulations, librarySubjects, searchSimulations, type LibrarySimulation } from "@/lib/app/library";
import { simulationCountLabel } from "@/lib/subjects/catalog";
import { completedMissions, MISSION_IDS, useAllMissions } from "@/lib/app/notebook";
import { toggleFavourite, useFavourites } from "@/lib/app/userState";
import { AppIcon, type AppIconName } from "./AppIcon";
import { simulationHref } from "./SimulationList";
import styles from "./library.module.css";

type Sort = "default" | "az" | "short";
const sorts: { id: Sort; label: string }[] = [
  { id: "default", label: "Featured order" }, { id: "az", label: "A to Z" }, { id: "short", label: "Shortest first" },
];
const minutes = (sim: LibrarySimulation) => Number(/\d+/.exec(sim.duration)?.[0] ?? 0);
const subjectCount = Object.fromEntries(librarySubjects.map((s) => [s.slug, librarySimulations.filter((sim) => sim.subject === s.slug).length]));

function Card({ sim, locale, done, favourite }: { sim: LibrarySimulation; locale: string; done: number; favourite: boolean }) {
  return <li className={`${styles.card} subject-${sim.subject}`}>
    <Link className={styles.cardLink} href={simulationHref(locale, sim.slug)}>
      <span className={styles.cardHead}>
        <i className={styles.cardIcon}><AppIcon name={sim.subject as AppIconName} size={22} /></i>
        <span className={styles.cardKind}><b>{sim.subjectName.split(" & ")[0].replace(" Science", "")}</b><small>{sim.kind}</small></span>
      </span>
      <h3>{sim.title}</h3>
      <p>{sim.outcome}</p>
      <span className={styles.cardFoot}>
        <span className={styles.pill}><AppIcon name="clock" size={14} />{sim.duration}</span>
        {done > 0 && <span className={`${styles.pill} ${styles.progress}`}>Missions {done}/{MISSION_IDS.length}</span>}
      </span>
    </Link>
    <button type="button" className={styles.heart} aria-pressed={favourite} aria-label={favourite ? `Remove ${sim.title} from favourites` : `Add ${sim.title} to favourites`} onClick={() => toggleFavourite(sim.slug)}>
      <AppIcon name="heart" filled={favourite} />
    </button>
  </li>;
}

/** Every simulation, with search, subject and sort filters. Home links here with #subject-slug. */
export function LibraryScreen({ locale }: { locale: string }) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  const [savedOnly, setSavedOnly] = useState(false);
  const favourites = useFavourites();
  const missions = useAllMissions();

  useEffect(() => {
    const fromHash = () => {
      const slug = decodeURIComponent(window.location.hash.slice(1));
      setSubject(librarySubjects.some((item) => item.slug === slug) ? slug : "");
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // Keep the chosen subject chip in view when the row scrolls sideways.
  useEffect(() => { document.querySelector(`.${styles.subjects} [aria-pressed="true"]`)?.scrollIntoView({ inline: "nearest", block: "nearest" }); }, [subject]);

  const results = useMemo(() => {
    let pool = librarySimulations.filter((sim) => (!subject || sim.subject === subject) && (!savedOnly || favourites.includes(sim.slug)));
    pool = searchSimulations(query, pool);
    if (sort === "az") pool = [...pool].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "short") pool = [...pool].sort((a, b) => minutes(a) - minutes(b));
    return pool;
  }, [query, subject, sort, savedOnly, favourites]);

  const choose = (slug: string) => { setSubject(slug); history.replaceState(null, "", slug ? `#${slug}` : window.location.pathname); };
  const filtered = Boolean(query.trim() || subject || savedOnly);
  const reset = () => { setQuery(""); setSavedOnly(false); choose(""); };

  return <div className={styles.library}>
    <header className={styles.hero}>
      <div>
        <p className={styles.eyebrow}>Simulation library</p>
        <h1>Explore every simulation</h1>
        <p className={styles.sub}>{simulationCountLabel()} hands-on labs across {librarySubjects.length} subjects. Search, filter and start experimenting.</p>
      </div>
      <label className={styles.search}>
        <span className={styles.srOnly}>Search simulations</span>
        <AppIcon name="search" size={20} />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by topic, concept or title" enterKeyHint="search" />
        {query && <button type="button" className={styles.clear} aria-label="Clear search" onClick={() => setQuery("")}><AppIcon name="close" size={18} /></button>}
      </label>
    </header>

    <div className={styles.subjects} role="group" aria-label="Subject">
      <button type="button" aria-pressed={!subject} onClick={() => choose("")}><AppIcon name="library" size={18} />All<b>{librarySimulations.length}</b></button>
      {librarySubjects.map((item) => <button key={item.slug} type="button" className={`subject-${item.slug}`} aria-pressed={subject === item.slug} onClick={() => choose(item.slug)}>
        <AppIcon name={item.slug as AppIconName} size={18} />{item.name.split(" & ")[0].replace(" Science", "")}<b>{subjectCount[item.slug]}</b>
      </button>)}
    </div>

    <div className={styles.toolbar}>
      <div className={styles.count}><p role="status"><b>{filtered ? results.length : simulationCountLabel()}</b> {results.length === 1 && filtered ? "simulation" : "simulations"}{subject && <> in {librarySubjects.find((s) => s.slug === subject)?.name}</>}</p>
        {filtered && <button type="button" className={styles.reset} onClick={reset}>Clear</button>}
      </div>
      <div className={styles.extras}>
        <button type="button" className={styles.toggle} aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}><AppIcon name="heart" size={16} filled={savedOnly} />Saved</button>
        <label className={styles.sort}><span>Sort</span>
          <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>{sorts.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
        </label>
      </div>
    </div>

    {results.length
      ? <ul className={styles.grid}>{results.map((sim) => <Card key={sim.slug} sim={sim} locale={locale} done={completedMissions(missions[sim.slug])} favourite={favourites.includes(sim.slug)} />)}</ul>
      : <div className={styles.empty}><strong>No simulations found</strong><p>{query.trim() ? `Nothing matches “${query}” with these filters.` : "Nothing matches these filters."}</p><button type="button" onClick={reset}>Show all simulations</button></div>}
  </div>;
}
