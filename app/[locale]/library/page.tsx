import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoleculeScreen } from "@/components/molecules/MoleculeScreen";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

// App screen (bottom-nav "Molecule" tab): the one molecule library. Each card opens its 3D structure.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/library", "Molecule library · Molecule Kit", "Browse every molecule in Molecule Kit with its structure, compare two molecules and watch reactions.", { unlisted: true });
}

export default async function LibraryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className="appScreen subject-chemistry">
      <h1 className="screenTitle">Molecules</h1>
      <MoleculeScreen />
    </main>
  );
}
