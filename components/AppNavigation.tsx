"use client";

import { watchSystemTheme, subscribeSettings } from "@/lib/settings/storage";
import Link from "next/link";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AppIcon, type AppIconName } from "@/components/app/AppIcon";
import { MoreTab } from "@/components/app/MoreTab";

export function AppNavigation({ locale }: { locale: string }) {
  const pathname = usePathname().replace(/\/$/, "");
  useEffect(watchSystemTheme, []);
  useEffect(() => subscribeSettings(() => {}), []);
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
  const tabs: { href: string; label: string; icon: AppIconName; match: (path: string) => boolean }[] = [
    { href: `/${locale}`, label: "Home", icon: "home", match: (path) => path === `/${locale}` || path === "" },
    { href: `/${locale}/simulations`, label: "Library", icon: "library", match: (path) => path.startsWith(`/${locale}/simulations`) || path.startsWith(`/${locale}/periodic-table`) },
    { href: `/${locale}/streak`, label: "Streak", icon: "flame", match: (path) => path.startsWith(`/${locale}/streak`) },
    { href: `/${locale}/favourites`, label: "Favourites", icon: "heart", match: (path) => path.startsWith(`/${locale}/favourites`) },
  ];

  return (
    <header className="kitNav">
      <nav aria-label="LearnerKits">
        {tabs.map(({ href, label, icon, match }) => (
          <Link key={href} href={href} aria-current={match(pathname) ? "page" : undefined}>
            <span className="kitNavIcon" aria-hidden="true"><AppIcon name={icon} /></span>
            <span>{label}</span>
          </Link>
        ))}
        <MoreTab locale={locale} current={["help", "privacy", "licenses"].some((page) => pathname.startsWith(`/${locale}/${page}`))} />
      </nav>
    </header>
  );
}
