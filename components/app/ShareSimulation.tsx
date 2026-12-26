"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { publicSiteUrl } from "@/lib/seo/metadata";
import { AppIcon } from "./AppIcon";
import styles from "./app.module.css";

export function ShareSimulation({ title, slug, locale }: { title: string; slug: string; locale: string }) {
  async function share() {
    const url = `${publicSiteUrl}/${locale}/simulations/${slug}/`;
    try {
      if (Capacitor.isNativePlatform()) await Share.share({ title, text: title, url });
      else if (navigator.share) await navigator.share({ title, url });
      else window.prompt("Copy this simulation link", `${title}\n${url}`);
    } catch (error) {
      if (error instanceof Error && /abort|cancel/i.test(error.name + error.message)) return;
      window.prompt("Copy this simulation link", `${title}\n${url}`);
    }
  }
  return <button type="button" className={styles.iconButton} aria-label="Share simulation" onClick={share}><AppIcon name="share" /></button>;
}
