"use client";

import Link from "next/link";
import type { LibrarySimulation } from "@/lib/app/library";
import { completedMissions, MISSION_IDS, useAllMissions } from "@/lib/app/notebook";
import { toggleFavourite, useFavourites } from "@/lib/app/userState";
import { AppIcon } from "./AppIcon";
import styles from "./app.module.css";

/** Link to a simulation: moon landing and orbital rescue have their own pages, every other one lives under [slug]. */
export const simulationHref = (locale: string, slug: string) => `/${locale}/simulations/${slug}/`;

export function SimulationCard({ sim, locale, missionsDone = 0 }: { sim: LibrarySimulation; locale: string; missionsDone?: number }) {
  const favourites = useFavourites();
  const favourite = favourites.includes(sim.slug);
  return <li className={`${styles.card} subject-${sim.subject}`}>
    <Link className={styles.cardLink} href={simulationHref(locale, sim.slug)}>
      <span className={styles.cardTop}><span className={styles.subjectTag}>{sim.subjectName}</span><small>{sim.kind}</small></span>
      <h3>{sim.title}</h3>
      <p>{sim.outcome}</p>
      <small className={styles.meta}>{sim.duration} · {sim.difficulty}{missionsDone > 0 && <> · <span className={styles.progress}>Missions {missionsDone}/{MISSION_IDS.length}</span></>}</small>
    </Link>
    <button type="button" className={styles.heart} aria-pressed={favourite} aria-label={favourite ? `Remove ${sim.title} from favourites` : `Add ${sim.title} to favourites`} onClick={() => toggleFavourite(sim.slug)}>
      <AppIcon name="heart" filled={favourite} />
    </button>
  </li>;
}

export function SimulationList({ sims, locale }: { sims: LibrarySimulation[]; locale: string }) {
  const missions = useAllMissions();
  return <ul className={styles.list}>{sims.map((sim) => <SimulationCard key={sim.slug} sim={sim} locale={locale} missionsDone={completedMissions(missions[sim.slug])} />)}</ul>;
}
