"use client";

import Link from "next/link";
import { simulationsFor } from "@/lib/app/library";
import { simulationCountLabel } from "@/lib/subjects/catalog";
import { useFavourites, useRecent } from "@/lib/app/userState";
import { AppIcon } from "./AppIcon";
import { SimulationList } from "./SimulationList";
import styles from "./app.module.css";

export function FavouritesScreen({ locale }: { locale: string }) {
  const favourites = useFavourites(), recent = useRecent();
  const saved = simulationsFor(favourites);
  const opened = simulationsFor(recent).filter((sim) => !favourites.includes(sim.slug));
  return <>
    <header className={styles.screenHead}><h1>Favourites</h1></header>
    {saved.length ? <SimulationList sims={saved} locale={locale} /> : <div className={styles.empty}>
      <AppIcon name="heart" size={28} />
      <p><strong>No favourites yet</strong>Tap the heart on any simulation to keep it here.</p>
      <Link className={styles.primary} href={`/${locale}/simulations/`}>Browse the library <AppIcon name="arrow" size={18} /></Link>
    </div>}
    {opened.length > 0 && <section className={styles.block} aria-labelledby="recent-title">
      <div className={styles.blockHead}><h2 id="recent-title">Recently opened</h2></div>
      <SimulationList sims={opened} locale={locale} />
    </section>}
    {!saved.length && !opened.length && <p className={styles.note}>{simulationCountLabel()} simulations are waiting in the library.</p>}
  </>;
}
