import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { isLocale, locales } from "@/lib/i18n/config";
import { localizedMetadata } from "@/lib/seo/metadata";
import { appName } from "@/lib/app/info";
import styles from "@/components/app/infoPage.module.css";

// Open-source code shipped inside the app. Their licences require the notice to travel with the
// app, so each text is read from node_modules at build time and always matches the bundled version.
// Add a package here when it starts shipping in the app bundle.
const shipped: { name: string; use: string }[] = [
  { name: "react", use: "User interface" },
  { name: "react-dom", use: "User interface" },
  { name: "scheduler", use: "User interface (part of React)" },
  { name: "next", use: "App framework" },
  { name: "@capacitor/core", use: "Android app shell" },
  { name: "@capacitor/android", use: "Android app shell" },
  { name: "@capacitor/app", use: "Back button handling" },
  { name: "@capacitor/filesystem", use: "Exporting files" },
  { name: "@capacitor/share", use: "Android share sheet" },
  { name: "@capacitor/local-notifications", use: "Daily reminder" },
  { name: "@capacitor-community/admob", use: "Ads" },
  { name: "cordova-plugin-purchase", use: "Remove-ads purchase (Google Play Billing)" },
];

function licenceFor(name: string) {
  const dir = path.join(process.cwd(), "node_modules", name);
  const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) as { version: string; license?: string };
  const file = readdirSync(dir).find((f) => /^licen[cs]e(\.md|\.txt)?$/i.test(f));
  if (!file) {
    // Some packages carry their licence text at the end of the README instead of a licence file.
    const readme = readdirSync(dir).find((f) => /^readme\.md$/i.test(f));
    const text = readme ? readFileSync(path.join(dir, readme), "utf8") : "";
    const start = text.search(/^#*\s*The MIT License/im);
    if (start < 0) throw new Error(`No licence file found for ${name}; add it before shipping.`);
    return { name, version: pkg.version, licence: pkg.license ?? "See text", text: text.slice(start).replace(/^#*\s*/, "").trim() };
  }
  return { name, version: pkg.version, licence: pkg.license ?? "See text", text: readFileSync(path.join(dir, file), "utf8").trim() };
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return localizedMetadata(locale, "/licenses", `Open-source licences · ${appName}`, `The open-source software ${appName} is built with, and its licences.`, { unlisted: true });
}

export default async function LicencesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const licences = shipped.map(({ name, use }) => ({ ...licenceFor(name), use }));
  return (
    <main className={`appScreen ${styles.page}`}>
      <Link className={styles.back} href={`/${locale}/molecule-kit`}><BuilderIcon name="back" />Home</Link>
      <header>
        <h1>Open-source licences</h1>
      </header>
      <p className={styles.lead}>{appName} is built with the open-source software below. We are grateful to its authors.</p>
      {licences.map((l) => (
        <section key={l.name} className={styles.licence}>
          <h3>{l.name} {l.version}</h3>
          <small>{l.use} · {l.licence}</small>
          <details><summary>Show licence</summary><pre>{l.text}</pre></details>
        </section>
      ))}
      <section className={styles.licence}>
        <h3>AndroidX libraries</h3>
        <small>Android app shell · Apache License 2.0</small>
        <p>Copyright The Android Open Source Project. Licensed under the Apache License, Version 2.0: <a href="https://www.apache.org/licenses/LICENSE-2.0">apache.org/licenses/LICENSE-2.0</a>.</p>
      </section>
    </main>
  );
}
