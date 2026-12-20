import styles from "@/components/app/app.module.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHome } from "@/components/app/AppHome";
import { isLocale } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";
import { appName } from "@/lib/app/info";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "", appName, "Interactive science simulations for physics, chemistry, maths, space, geography and environmental science. Works offline.", {});
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <main className={`appScreen ${styles.homeScreen}`}><AppHome locale={locale} /></main>;
}
