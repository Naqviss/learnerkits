import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { articleSummaries } from "@/lib/articles/catalog";
import { ArticleCard } from "@/components/articles/ArticleCard";
import { authors, getAuthor } from "@/lib/authors";
import { breadcrumbJsonLd, jsonLd, localizedMetadata, localizedUrl, siteName, siteUrl } from "@/lib/seo/metadata";
import styles from "@/components/articles/articles.module.css";

type Props = { params: Promise<{ locale: string; slug: string }> };
export function generateStaticParams() { return authors.map((a) => ({ locale: "en", slug: a.slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const author = getAuthor(slug);
  if (locale !== "en" || !author) return {};
  return localizedMetadata("en", `/authors/${slug}`, `${author.name}, ${author.role} | LearnerKits`, author.bio.slice(0, 155).replace(/\s+\S*$/, "") + "…", { englishOnly: true });
}

export default async function AuthorPage({ params }: Props) {
  const { locale, slug } = await params;
  const author = getAuthor(slug);
  if (locale !== "en" || !author) notFound();
  const written = articleSummaries.filter((article) => article.author === slug);
  const url = localizedUrl("en", `/authors/${slug}`);
  const person = {
    "@context": "https://schema.org", "@type": "ProfilePage", "@id": url, url,
    mainEntity: { "@type": "Person", "@id": `${url}#person`, name: author.name, jobTitle: author.role, description: author.bio, knowsAbout: author.expertise, url, worksFor: { "@type": "Organization", name: siteName, url: siteUrl } },
  };
  return <main className={`container ${styles.page}`}>
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(person)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd("en", [{ name: "Home", path: "/" }, { name: "Authors", path: "/authors" }, { name: author.name, path: `/authors/${slug}` }]))} />
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/en/authors">Authors</Link><span aria-hidden="true">/</span><span aria-current="page">{author.name}</span></nav>
    <header className={styles.hero}>
      <span className={styles.authorMark} aria-hidden="true">{author.initials}</span>
      <span className="eyebrow">{author.role}</span>
      <h1>{author.name}</h1>
      <p>{author.bio}</p>
      <div className={styles.byline}><span>{author.credential}</span><span>Topics: {author.expertise.join(", ")}</span></div>
    </header>
    <section aria-labelledby="written-title"><h2 id="written-title">Articles by {author.name}</h2>
      <div className={styles.grid}>{written.map((article) => <ArticleCard key={article.slug} article={article} />)}</div>
    </section>
    <p>How LearnerKits checks its content: <Link href="/en/editorial-policy">editorial policy</Link>.</p>
  </main>;
}
