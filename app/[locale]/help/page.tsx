import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelpCenter } from "@/components/help/HelpCenter";
import { jsonLd, localizedMetadata, breadcrumbJsonLd } from "@/lib/seo/metadata";
import styles from "@/components/help/help.module.css";

export function generateStaticParams() { return [{ locale: "en" }]; }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  if ((await params).locale !== "en") return {};
  return localizedMetadata("en", "/help", "Help: Using LearnerKits", "How to sign in, register, join a class, revise with Exam Prep, take mock exams, run the Teacher Kit and fix common problems on LearnerKits.", { englishOnly: true });
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  return <main className="container sitePage">
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd("en", [{ name: "Home", path: "/" }, { name: "Help", path: "/help" }]))} />
    <header className={`sitePageIntro ${styles.hero}`}>
      <span className="eyebrow">Help centre</span>
      <h1>How to use LearnerKits</h1>
      <p>Step-by-step guides for students, parents, teachers and institute owners: signing in, your workspace, classes, exam prep, mock exams, the Teacher Kit and fixes for common problems. Search below, or pick who you are to see only what applies to you.</p>
    </header>
    <HelpCenter />
  </main>;
}
