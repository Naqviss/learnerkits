import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoleculeExplorer, type MoleculeRow } from "@/components/molecules/MoleculeExplorer";
import { isLocale } from "@/lib/i18n/config";
import { breadcrumbJsonLd, jsonLd, localizedMetadata, siteName, siteUrl } from "@/lib/seo/metadata";
import { angleShort, coreMoleculeSlugs, moleculeReferences, plainFormula } from "@/lib/seo/molecules";

// The one molecule reference page. It replaced 118 template-built /en/molecules/<slug> pages
// (November 2026 thin-content clean-up): each molecule now opens from the table below in a dialog,
// at /en/molecules#<slug>, and the old URLs 301 there (lib/seo/legacy-redirects.ts).

export function generateStaticParams() {
  return [{ locale: "en" }];
}

const title = "VSEPR Shapes Chart: Molecular Geometry & Bond Angles (3D)";
const description = `VSEPR chart of ${moleculeReferences.length} molecules and ions: molecular and electron geometry, bond angles, hybridization and polarity, each with a 3D model.`;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  if (!isLocale(raw) || raw !== "en") return {};
  return localizedMetadata(raw, "/molecules", title, description, {
    keywords: ["VSEPR chart", "VSEPR shapes", "molecular geometry chart", "bond angles chart", "molecular shapes table", "AXE notation", "electron geometry vs molecular geometry", "3D molecule viewer"],
    englishOnly: true,
  });
}

const domainOrder = (row: { domains: number; lonePairs: number }) => row.domains * 10 + row.lonePairs;

export default async function MoleculesIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || locale !== "en") notFound();
  const rows: MoleculeRow[] = [...moleculeReferences]
    .sort((a, b) => domainOrder(a) - domainOrder(b) || a.index - b.index)
    .map((m) => ({ index: m.index, slug: m.slug, formula: m.formula, asciiFormula: plainFormula(m), name: m.name, center: m.center, outer: m.outer, bondingPairs: m.bondingPairs, lonePairs: m.lonePairs, axe: m.axe, shape: m.shape, electronGeometry: m.electronGeometry, bondAngle: m.bondAngle, angle: angleShort(m), hybridization: m.hybridization, polarity: m.polarity, core: coreMoleculeSlugs.has(m.slug) }));

  const collection = {
    "@context": "https://schema.org",
    "@type": ["CollectionPage", "LearningResource"],
    name: "VSEPR shapes chart",
    description,
    url: `${siteUrl}/en/molecules`,
    inLanguage: "en",
    isAccessibleForFree: true,
    learningResourceType: ["Reference table", "Interactive 3D model"],
    educationalLevel: "Grades 9–12 and introductory college chemistry",
    teaches: ["VSEPR theory", "Molecular geometry", "Electron geometry", "Bond angles", "Hybridization", "Molecular polarity"],
    audience: { "@type": "EducationalAudience", educationalRole: ["student", "teacher"] },
    isPartOf: { "@type": "WebSite", name: siteName, url: siteUrl },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: rows.length,
      // One entry per molecule with the same facts as its table row, so search engines and AI
      // assistants can answer "SF4 molecular geometry" or "is NH3 polar" from this page (each old
      // /en/molecules/<slug> URL 301s to its row here).
      itemListElement: rows.map((m, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "DefinedTerm",
          "@id": `${siteUrl}/en/molecules#${m.slug}`,
          name: `${m.formula} (${m.name})`,
          alternateName: m.asciiFormula,
          termCode: m.axe,
          url: `${siteUrl}/en/molecules#${m.slug}`,
          description: `${m.asciiFormula} (${m.name[0].toLowerCase()}${m.name.slice(1)}) has a ${m.shape.toLowerCase()} molecular geometry and ${m.electronGeometry.toLowerCase()} electron geometry, bond angle ${m.bondAngle.replace("≈ ", "about ")}${m.hybridization ? `, ${m.hybridization} hybridization` : ""}, ${m.lonePairs} lone pair${m.lonePairs === 1 ? "" : "s"} on ${m.center}; ${m.polarity === "Ion" ? "a polyatomic ion" : m.polarity.toLowerCase()}.`,
          inDefinedTermSet: `${siteUrl}/en/molecules`,
        },
      })),
    },
  };
  const breadcrumbs = breadcrumbJsonLd("en", [
    { name: "Molecule Kit", path: "/molecule-kit" },
    { name: "VSEPR shapes chart", path: "/molecules" },
  ]);

  return (
    <main className="appScreen subject-chemistry">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(collection)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbs)} />
      <h1 className="screenTitle">Reference</h1>
      <MoleculeExplorer rows={rows} />
    </main>
  );
}
