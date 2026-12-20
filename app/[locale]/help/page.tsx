import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpGuide } from "@/components/app/HelpGuide";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";
import { appName, contactEmail } from "@/lib/app/info";
import styles from "@/components/app/infoPage.module.css";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/help", `Help · ${appName}`, `How to use ${appName}: the library, favourites, simulations, the Molecule Builder and the periodic table.`, { unlisted: true });
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className={`appScreen ${styles.page}`}>
      <header>
        <h1>Help</h1>
        <p className={styles.lead}>How to use {appName}. Search, or tap a topic to open it.</p>
      </header>
      <HelpGuide />
      <section>
        <h2>Still stuck?</h2>
        <p>Email <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`${appName} help`)}`}>{contactEmail}</a> and tell us what you were trying to do. <Link href={`/${locale}/privacy`}>Privacy policy</Link></p>
      </section>
    </main>
  );
}
