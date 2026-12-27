"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { prefersReducedMotion, subscribeSettings } from "@/lib/settings/storage";
import { visibleSubjectSlugs, type SubjectSlug } from "@/lib/subjects/catalog";
import { AppIcon } from "./AppIcon";
import { LunarPreview } from "./LunarPreview";
import { simulationHref } from "./SimulationList";
import { SubjectPreview } from "./SubjectPreview";
import styles from "./home.module.css";

const features = {
  biology: { name: "Biology", title: "Inside the human body", slug: "human-body-3d", prompt: "Locate the brain, heart and airways, then connect each structure to its job.", color: "#604354" },
  space: { name: "Space", title: "Phases of the Moon", slug: "moon-phases-3d", prompt: "Move the Moon around its orbit and match each view to the amount of sunlight we see.", color: "#344263" },
  physics: { name: "Physics", title: "Time a pendulum", slug: "pendulum-physics", prompt: "Change the length and see how it changes the time for one complete swing.", color: "#584837" },
  chemistry: { name: "Chemistry", title: "Molecular shape", slug: "molecular-geometry-3d", prompt: "Compare water and carbon dioxide to see how bonds create different shapes.", color: "#295365" },
  geography: { name: "Geography", title: "Continents in motion", slug: "plate-motion-lab", prompt: "Run time forward and watch two plates separate at only two centimetres a year.", color: "#3b5954" },
  "environmental-science": { name: "Environmental science", title: "Power from sunlight", slug: "renewable-energy-grid-simulator", prompt: "Change the number of sunlit panels and measure the electricity they produce.", color: "#415d44" },
  mathematics: { name: "Mathematics", title: "How much is half?", slug: "fraction-visualizer", prompt: "Shade one eighth at a time and stop when the circle is exactly half full.", color: "#514361" },
} satisfies Record<SubjectSlug, { name: string; title: string; slug: string; prompt: string; color: string }>;

const subjects = (Object.keys(features) as SubjectSlug[]).filter(slug => visibleSubjectSlugs.includes(slug));
const rotationMs = 5000;

export function FeaturedLabs({ locale }: { locale: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [visible, setVisible] = useState(true);
  const autoplay = playing && !hovering && visible;
  const subject = subjects[index];
  const feature = features[subject];

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionChanged = () => setPlaying(!prefersReducedMotion());
    const visibilityChanged = () => setVisible(!document.hidden);
    motionChanged();
    visibilityChanged();
    const unsubscribe = subscribeSettings(() => { if (prefersReducedMotion()) setPlaying(false); });
    media.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      unsubscribe();
      media.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % subjects.length), rotationMs);
    return () => window.clearInterval(timer);
  }, [autoplay]);

  function select(next: number) {
    setPlaying(false);
    setIndex((next + subjects.length) % subjects.length);
  }

  return <section className={styles.lab} aria-roledescription="carousel" aria-label="Featured subject labs"
    style={{ "--lab-glow": feature.color } as CSSProperties}
    onPointerEnter={event => setHovering(event.pointerType === "mouse")} onPointerLeave={() => setHovering(false)}>
    <div key={subject} className={styles.slide} role="group" aria-roledescription="slide" aria-label={feature.name}
      onFocusCapture={() => setPlaying(false)} onPointerDown={() => setPlaying(false)}>
      <div className={styles.copy}>
        <span className={styles.kicker}><AppIcon name={subject} size={16} />{feature.name}</span>
        <h2>{feature.title}</h2>
        <p>{feature.prompt}</p>
        <Link href={simulationHref(locale, feature.slug)} className={styles.launch}>Explore lab <AppIcon name="arrow" size={18} /></Link>
      </div>
      {/* The outer carousel is the only automatic motion. Inner lab controls stay stable until used. */}
      {subject === "space" ? <LunarPreview autoplay={false} /> : <SubjectPreview subject={subject} autoplay={false} />}
    </div>
    <div className={styles.carouselNav}>
      <button type="button" onClick={() => setPlaying(current => !current)}>{playing ? "Pause" : "Play"}</button>
      <div className={styles.dots} role="group" aria-label="Choose a subject">
        {subjects.map((item, i) => <button key={item} type="button" aria-label={features[item].name} aria-pressed={i === index}
          title={features[item].name} onClick={() => select(i)}><AppIcon name={item} size={17} /></button>)}
      </div>
      <div className={styles.arrows}>
        <button type="button" aria-label="Previous subject" onClick={() => select(index - 1)}>‹</button>
        <button type="button" aria-label="Next subject" onClick={() => select(index + 1)}>›</button>
      </div>
    </div>
  </section>;
}
