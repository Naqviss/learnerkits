import styles from "./kit.module.css";
import { HomePreview } from "./HomePreview";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { breadcrumbJsonLd, jsonLd, localizedMetadata, simulationJsonLd, subjectCollectionJsonLd } from "@/lib/seo/metadata";
import { getMoleculeKitCopy, moleculeKitLabs, moleculeKitSimSlugs } from "@/lib/seo/molecule-kit-content";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return {};
  const copy = getMoleculeKitCopy(raw);
  return localizedMetadata(raw, "/molecule-kit", copy.metaTitle, copy.metaDescription, { keywords: copy.keywords });
}

export default async function MoleculeKitPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw;
  const copy = getMoleculeKitCopy(locale);
  const chemistryName = "Chemistry";
  const kitSimulations = moleculeKitSimSlugs.map((slug) => ({ slug, ...moleculeKitLabs[slug] }));

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: copy.title, path: "/molecule-kit" },
  ]);
  const collection = subjectCollectionJsonLd({
    locale,
    path: "/molecule-kit",
    name: copy.title,
    description: copy.metaDescription,
    simulations: kitSimulations.map((sim) => ({ name: sim.title, path: `/simulations/${sim.slug}`, description: sim.outcome })),
  });
  const kitApp = simulationJsonLd({
    locale,
    path: "/molecule-kit",
    title: copy.title,
    description: copy.metaDescription,
    subject: chemistryName,
    concepts: ["Valence", "Chemical bonding", "VSEPR theory", "Molecular geometry", "Bond angles", "Lone pairs"],
  });

  return (
    <main className={`appScreen subject-chemistry ${styles.screen}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumb)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(collection)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(kitApp)} />
      <HomePreview title={copy.title} locale={locale} />
    </main>
  );
}
