import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StreakScreen } from "@/components/streak/StreakScreen";
import { isLocale } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/streak", "Streaks", "Daily lessons and streaks for your subjects.", { unlisted: true });
}

export default async function Streak({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <main className="appScreen"><StreakScreen /></main>;
}
