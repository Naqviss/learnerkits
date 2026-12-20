import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeHub } from "@/components/practice/PracticeHub";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

// App screen (bottom-nav tab). Kept out of search: it is a tool, not an 800-word content page.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/practice", "Practice · Molecule Kit", "Chemistry flashcards, practice tests, equation balancing and a molar mass calculator.", { unlisted: true });
}

export default async function PracticePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className="appScreen subject-chemistry">
      <PracticeHub />
    </main>
  );
}
