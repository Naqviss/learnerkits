import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FavouritesScreen } from "@/components/app/FavouritesScreen";
import { isLocale } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/favourites", "Favourites", "Your saved simulations.", { unlisted: true });
}

export default async function Favourites({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <main className="appScreen"><FavouritesScreen locale={locale} /></main>;
}
