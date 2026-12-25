"use client";

import Link from "next/link";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AdBanner } from "@/components/app/AdBanner";
import { InterstitialAd } from "@/components/app/InterstitialAd";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";

export function AppNavigation({ locale }: { locale: string }) {
  const pathname = usePathname().replace(/\/$/, "");
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = App.addListener("backButton", ({ canGoBack }) => {
      const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
      if (dialog) {
        if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
      } else if (canGoBack) {
        window.history.back();
      } else {
        void App.minimizeApp();
      }
    });
    return () => { void listener.then((handle) => handle.remove()); };
  }, []);
  const tabs = [
    { href: `/${locale}/molecule-kit`, label: "Home", icon: "home" },
    { href: `/${locale}/simulations/molecule-builder-3d`, label: "Builder", icon: "attach" },
    { href: `/${locale}/library`, label: "Molecule", icon: "molecule" },
    { href: `/${locale}/practice`, label: "Practice", icon: "practice" },
    { href: `/${locale}/periodic-table`, label: "Elements", icon: "table" },
  ] as const;

  return (
    <header className="kitNav">
      <AdBanner />
      <InterstitialAd />
      <nav className="container" aria-label="Molecule Kit">
        {tabs.map(({ href, label, icon }, index) => {
          const current = pathname === href || (label === "Molecule" && !!pathname?.includes("/simulations/molecular-geometry-3d")) || (index === 0 && (!pathname || pathname === `/${locale}`));
          return (
            <Link key={href} href={href} aria-current={current ? "page" : undefined}>
              <span className="kitNavIcon" aria-hidden="true"><BuilderIcon name={icon} /></span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
