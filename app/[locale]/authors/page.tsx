import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articleSummaries } from "@/lib/articles/catalog";
import { authors } from "@/lib/authors";
import { breadcrumbJsonLd, jsonLd, localizedMetadata, localizedUrl } from "@/lib/seo/metadata";
import styles from "@/components/articles/articles.module.css";

export function generateStaticParams() { return [{ locale: "en" }]; }
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  if ((await params).locale !== "en") return {};
  return localizedMetadata("en", "/authors", "Our Authors: The People Behind LearnerKits Articles", "Meet the chemistry, edtech, design, STEM and writing specialists who write and review the LearnerKits articles and labs.", { englishOnly: true });
}

export default async function AuthorsPage({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== "en") notFound();
  return <main className={`container ${styles.page}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd("en", [{ name: "Home", path: "/" }, { name: "Authors", path: "/authors" }]))} />
    <header className={styles.indexHero}><span className="eyebrow">Our team</span><h1>The people behind LearnerKits</h1><p>Every article is credited to one of five specialists. Read about their backgrounds and find the articles they wrote.</p></header>
    <div className={styles.grid}>
      {authors.map((a) => {
        const count = articleSummaries.filter((article) => article.author === a.slug).length;
        return <article key={a.slug} className={styles.card}><span className={styles.authorMark} aria-hidden="true">{a.initials}</span><h2><Link href={`/en/authors/${a.slug}`}>{a.name}</Link></h2><p><strong>{a.role}</strong></p><p>{a.bio}</p><p><Link href={`/en/authors/${a.slug}`}>{count} {count === 1 ? "article" : "articles"} →</Link></p></article>;
      })}
    </div>
    <p>Read how we write and check content in our <Link href="/en/editorial-policy">editorial policy</Link>.</p>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "CollectionPage", name: "LearnerKits authors", url: localizedUrl("en", "/authors"), mainEntity: { "@type": "ItemList", itemListElement: authors.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: localizedUrl("en", `/authors/${a.slug}`) })) } })} />
  </main>;
}
