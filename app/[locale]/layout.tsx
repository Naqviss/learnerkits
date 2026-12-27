import "../globals.css";
import "../app-shell.css";
import { LaunchSplash } from "@/components/app/LaunchSplash";
import { NotebookSync } from "@/components/app/NotebookSync";
import { AdBanner } from "@/components/app/AdBanner";
import { AdBreaks } from "@/components/app/AdBreaks";
import { StreakReminders } from "@/components/streak/StreakReminders";
import { AppNavigation } from "@/components/AppNavigation";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, localeDirection, locales } from "@/lib/i18n/config";
import { siteUrl } from "@/lib/seo/metadata";
import { appName } from "@/lib/app/info";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: appName,
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  viewportFit: process.env.NEXT_PUBLIC_APP_TARGET === "android" ? "cover" : undefined,
  themeColor: "#f5f6fc",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// Same settings boot as the website: labs read data-theme and data-motion.
const themeBoot = `(function(){try{var raw=localStorage.getItem('science-sim-settings-v1');var s=raw?JSON.parse(raw):{};var t=s.theme||'light';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;document.documentElement.dataset.motion=s.motion||'system'}catch(e){document.documentElement.dataset.theme='light'}})();`;

// Run before the body paints so navigation and content enter together.
const launchBoot = `(function(){
  var root=document.documentElement;
  if(root.dataset.motion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  try{if(sessionStorage.getItem('learnerkits-launched'))return;}catch(e){}
  root.dataset.launching=String(performance.now());
  setTimeout(function(){root.removeAttribute('data-launching')},2400);
})();`;

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const android = process.env.NEXT_PUBLIC_APP_TARGET === "android";
  return (
    <html data-app-target={android ? "android" : undefined} data-theme="light" data-scroll-behavior="smooth" lang={locale === "zh" ? "zh-Hans" : locale} dir={localeDirection(locale)} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBoot + launchBoot }} /></head>
      <body>
        <LaunchSplash />
        <NotebookSync />
        <StreakReminders />
        <AdBreaks />
        <AdBanner />
        <AppNavigation locale={locale} />
        {children}
      </body>
    </html>
  );
}
