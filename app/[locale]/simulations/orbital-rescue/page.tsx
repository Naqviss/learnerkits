import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/getMessages";
import { localizedMetadata } from "@/lib/seo/metadata";
import { simulationBySlug } from "@/lib/app/library";
import { SimulationFrame } from "@/components/app/SimulationFrame";

const OrbitalRescueClient = dynamic(() => import("@/components/simulation/OrbitalRescueClient").then((module) => module.OrbitalRescueClient));

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const sim = simulationBySlug["orbital-rescue"];
  if (!isLocale(locale) || !sim) return {};
  return localizedMetadata(locale, "/simulations/orbital-rescue", sim.title, sim.outcome, { unlisted: true });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const sim = simulationBySlug["orbital-rescue"];
  if (!isLocale(locale) || !sim) notFound();
  const m = getMessages(locale);
  return <SimulationFrame locale={locale} sim={sim}>
    <Suspense fallback={<div className="simLayout" aria-busy="true"><section className="simViewport"><div className="statusBanner"><strong>{sim.title}</strong><span>{m.loading.environment}</span></div></section></div>}><OrbitalRescueClient m={m} /></Suspense>
  </SimulationFrame>;
}
