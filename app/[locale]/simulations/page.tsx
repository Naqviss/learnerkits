import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LibraryScreen } from "@/components/app/LibraryScreen";
import { isLocale } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/simulations", "Library", "Every simulation in LearnerKits, by subject.", { unlisted: true });
}

export default async function Library({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <main className="appScreen" style={{ width: "min(100% - 24px, 1120px)" }}><LibraryScreen locale={locale} /></main>;
}
