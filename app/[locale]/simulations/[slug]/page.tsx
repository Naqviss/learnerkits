import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { isLocale, locales, type Locale } from "@/lib/i18n/config";
import { getEducationCopy, getLocalizedSubject } from "@/lib/i18n/content";
import { localizedMetadata } from "@/lib/seo/metadata";
import { getSimulationCard, getSubjectForSimulation, isVisibleSubjectSlug, visibleSubjectSlugs } from "@/lib/subjects/catalog";
import { practicalSlugs } from "@/lib/simulations/practical/catalog";
import { interactiveMathSlugs } from "@/lib/simulations/mathematicsLabs/interactive";
import { moleculeKitSimSlugs } from "@/lib/seo/molecule-kit-content";
import { simulationBySlug } from "@/lib/app/library";
import { SimulationFrame, RememberOpened } from "@/components/app/SimulationFrame";
import { LabNotebook } from "@/components/app/LabNotebook";
import { studentGuides } from "@/lib/simulations/practical/student-guides";
import type { InvestigationSlug } from "@/lib/simulations/practical/investigations";
import { MoleculeBuilder } from "@/components/subjects/chemistry/builder/MoleculeBuilder";
import { GeometryLab } from "@/components/subjects/chemistry/GeometryLab";

const interactiveMathSlugSet = new Set<string>(interactiveMathSlugs);
const PracticalLab = dynamic(() => import("@/components/simulation/practical/PracticalLab"));
const ConceptLabClient = dynamic(() => import("@/components/simulation/ConceptLabClient").then((module) => module.ConceptLabClient));
const ChemistryActivitiesClient = dynamic(() => import("@/components/subjects/chemistry/ChemistryActivitiesClient").then((module) => module.ChemistryActivitiesClient));
const PhysicsActivitiesClient = dynamic(() => import("@/components/subjects/physics/PhysicsActivitiesClient").then((module) => module.PhysicsActivitiesClient));
const SpaceActivitiesClient = dynamic(() => import("@/components/subjects/space/SpaceActivitiesClient").then((module) => module.SpaceActivitiesClient));
const GeographyActivitiesClient = dynamic(() => import("@/components/subjects/geography/GeographyActivitiesClient").then((module) => module.GeographyActivitiesClient));
const BiologyActivitiesClient = dynamic(() => import("@/components/subjects/biology/BiologyActivitiesClient").then((module) => module.BiologyActivitiesClient));
const MathematicsActivitiesClient = dynamic(() => import("@/components/subjects/mathematics/MathematicsActivitiesClient").then((module) => module.MathematicsActivitiesClient));
const InteractiveMathLab = dynamic(() => import("@/components/subjects/mathematics/labs/InteractiveMathLab").then((module) => module.InteractiveMathLab));
const EnvironmentalActivitiesClient = dynamic(() => import("@/components/subjects/environmental/EnvironmentalActivitiesClient").then((module) => module.EnvironmentalActivitiesClient));

export const dynamicParams = false;

// Moon Landing and Orbital Rescue are separate routes next to this one.
const ownRoutes = new Set(["moon-landing", "orbital-rescue"]);

export function generateStaticParams() {
  return locales.flatMap((locale) => visibleSubjectSlugs.flatMap((subject) => getLocalizedSubject("en", subject).simulations
    .filter((simulation) => !ownRoutes.has(simulation.slug))
    .map((simulation) => ({ locale, slug: simulation.slug }))));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const sim = simulationBySlug[slug];
  if (!isLocale(locale) || !sim) return {};
  return localizedMetadata(locale, `/simulations/${slug}`, sim.title, sim.outcome, { unlisted: true });
}

export default async function SimulationPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const baseSubject = getSubjectForSimulation(slug);
  const baseSimulation = getSimulationCard(slug);
  const sim = simulationBySlug[slug];
  if (!baseSubject || !baseSimulation || !sim || !isVisibleSubjectSlug(baseSubject.slug) || ownRoutes.has(slug)) notFound();
  // The two Molecule Kit labs bring their own app bar (Undo, Redo, options), so they skip the frame.
  if ((moleculeKitSimSlugs as readonly string[]).includes(slug)) return <main className="labScreen subject-chemistry">
    <RememberOpened slug={slug} />
    {slug === "molecule-builder-3d" ? <MoleculeBuilder locale={locale} /> : <GeometryLab locale={locale} />}
    <LabNotebook sim={sim} />
  </main>;
  const safeLocale = locale as Locale;
  const subject = getLocalizedSubject(safeLocale, baseSubject.slug);
  const simulation = subject.simulations.find((item) => item.slug === slug);
  if (!simulation) notFound();
  const copy = getEducationCopy(safeLocale);
  const activity = practicalSlugs.has(slug) ? <PracticalLab key={slug} slug={slug}/> : baseSubject.slug === "environmental-science"
    ? <EnvironmentalActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
    : baseSubject.slug === "mathematics"
      ? interactiveMathSlugSet.has(slug) ? <InteractiveMathLab key={slug} locale={safeLocale} simulation={simulation}/> : <MathematicsActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
      : baseSubject.slug === "biology"
        ? <BiologyActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
        : baseSubject.slug === "geography"
          ? <GeographyActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
          : baseSubject.slug === "space"
            ? <SpaceActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
            : baseSubject.slug === "physics"
              ? <PhysicsActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
              : baseSubject.slug === "chemistry"
                ? <ChemistryActivitiesClient key={slug} locale={safeLocale} subject={subject} simulation={simulation}/>
                : <ConceptLabClient locale={safeLocale} subject={subject} simulation={simulation} copy={{ lab: copy.lab }}/>;
  return <SimulationFrame locale={locale} sim={sim} guide={studentGuides[slug as InvestigationSlug]}>{activity}</SimulationFrame>;
}
