"use client";

import { ShareSimulation } from "@/components/app/ShareSimulation";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { rememberOpened, toggleFavourite, useFavourites } from "@/lib/app/userState";
import type { LibrarySimulation } from "@/lib/app/library";
import { AboutSheetTrigger } from "./SimulationInfo";
import { LabNotebook, type LabGuide } from "./LabNotebook";
import { AppIcon } from "./AppIcon";
import styles from "./app.module.css";

/** App bar and frame around one simulation: back, title, favourite, and an info sheet. */
export function SimulationFrame({ locale, sim, guide, children }: { locale: string; sim: LibrarySimulation; guide?: LabGuide; children: ReactNode }) {
  const favourites = useFavourites();
  const favourite = favourites.includes(sim.slug);
  const [canGoBack, setCanGoBack] = useState(false);
  useEffect(() => { rememberOpened(sim.slug); setCanGoBack(window.history.length > 1); }, [sim.slug]);
  return <main className={`${styles.frame} subject-${sim.subject}`}>
    <header className={styles.frameBar}>
      {canGoBack
        ? <button type="button" className={styles.iconButton} aria-label="Back" onClick={() => window.history.back()}><AppIcon name="back" /></button>
        : <Link className={styles.iconButton} href={`/${locale}/simulations/`} aria-label="Back to library"><AppIcon name="back" /></Link>}
      <h1>{sim.title}<small>{sim.subjectName}</small></h1>
      <button type="button" className={styles.iconButton} aria-pressed={favourite} aria-label={favourite ? "Remove from favourites" : "Add to favourites"} onClick={() => toggleFavourite(sim.slug)}><AppIcon name="heart" filled={favourite} /></button>
      <ShareSimulation locale={locale} slug={sim.slug} title={sim.title} />
        <AboutSheetTrigger sim={sim} />
    </header>
    <section className={`${styles.stage} simulationEngine`} aria-label={`${sim.title} interactive simulation`}>{children}</section>
    <LabNotebook sim={sim} guide={guide} />
  </main>;
}

/** Records a simulation as recently opened when it has no frame of its own. */
export function RememberOpened({ slug }: { slug: string }) {
  useEffect(() => rememberOpened(slug), [slug]);
  return null;
}
