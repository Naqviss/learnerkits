import "../globals.css";
import { AppNavigation } from "@/components/AppNavigation";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, localeDirection, locales } from "@/lib/i18n/config";
import { siteUrl } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Molecule Kit",
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  viewportFit: process.env.NEXT_PUBLIC_APP_TARGET === "android" ? "cover" : undefined,
  themeColor: "#f5f6fc",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const android = process.env.NEXT_PUBLIC_APP_TARGET === "android";
  return (
    <html data-app-target={android ? "android" : undefined} lang={locale === "zh" ? "zh-Hans" : locale} dir={localeDirection(locale)}>
      <body>
        <AppNavigation locale={locale} />
        {children}
      </body>
    </html>
  );
}
