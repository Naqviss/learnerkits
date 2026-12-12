import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoleculeBuilder } from "@/components/subjects/chemistry/builder/MoleculeBuilder";
import { GeometryLab } from "@/components/subjects/chemistry/GeometryLab";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";
import { moleculeKitLabs, moleculeKitSimSlugs } from "@/lib/seo/molecule-kit-content";

type Props = { params: Promise<{ locale: string; slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) => moleculeKitSimSlugs.map((slug) => ({ locale, slug })));
}

async function resolveLab({ params }: Props) {
  const { locale, slug } = await params;
  const lab = moleculeKitSimSlugs.find((candidate) => candidate === slug);
  if (!isLocale(locale) || !lab) notFound();
  return { locale, slug: lab };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slug } = await resolveLab(props);
  const { title, outcome } = moleculeKitLabs[slug];
  return localizedMetadata(locale, `/simulations/${slug}`, title, outcome);
}

export default async function LabPage(props: Props) {
  const { locale, slug } = await resolveLab(props);
  return (
    <main className="labScreen subject-chemistry">
      {slug === "molecule-builder-3d" ? <MoleculeBuilder locale={locale} /> : <GeometryLab />}
    </main>
  );
}
