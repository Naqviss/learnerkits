import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PeriodicTable } from "@/components/elements/PeriodicTable";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

// App screen (bottom-nav tab). Kept out of search: it is a tool, not an 800-word content page.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/periodic-table", "Periodic table · Molecule Kit", "All 118 elements: tap one to see its group, period and block, and the molecules in the kit that contain it.", { unlisted: true });
}

export default async function PeriodicTablePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className="labScreen subject-chemistry">
      <PeriodicTable locale={locale} />
    </main>
  );
}
