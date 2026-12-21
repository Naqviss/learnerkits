import { describe, expect, it } from "vitest";
import { brandedTitle } from "@/lib/seo/metadata";
import { articleShareImagePath } from "@/lib/seo/share-card";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { renderToStaticMarkup } from "react-dom/server";
import { articles, getArticle } from "@/lib/articles";
import { articleCategories, getArticlesForSimulation } from "@/lib/articles/catalog";
import { getSimulationCard, getSubjectForSimulation, isVisibleSubjectSlug } from "@/lib/subjects/catalog";
import { articleJsonLd } from "@/lib/articles/seo";
import { articleImages } from "@/lib/articles/images";
import { articleFigures, getArticleFigure } from "@/lib/articles/figures";
import { localizedUrl, siteUrl } from "@/lib/seo/metadata";
import { ArticleBody } from "@/components/articles/ArticleBody";
import sitemap from "@/app/sitemap";
import { GET } from "@/app/llms.txt/route";
import ArticlePage, { generateMetadata } from "@/app/[locale]/articles/[slug]/page";
import ArticlesPage from "@/app/[locale]/articles/page";

const environmentalArticle = "environmental-science-climate-simulations-for-students";
const thirdWave = new Set(["how-to-teach-molecules-with-a-3d-molecule-kit"]);
const updateNote = "whats-new-in-the-molecule-kit";
const secondWave = new Set(["virtual-labs-vs-real-labs-what-students-learn", "ai-tutor-vs-teacher-vs-textbook-vs-simulation", "learn-physics-without-memorizing-formulas", "why-does-the-moon-change-shape", "climate-change-explained-interactive-experiments"]);

describe("article publishing", () => {
  it("publishes nineteen distinct articles with the requested category lengths and navigable sections", () => {
    expect(articles).toHaveLength(19);
    expect(new Set(articles.map((article) => article.slug)).size).toBe(19);
    expect(articles.filter((article) => article.category === "AI in Education")).toHaveLength(6);
    expect(articles.filter((article) => article.category === "Educational Technology")).toHaveLength(9);
    expect(articles.filter((article) => article.category === "Science Concepts")).toHaveLength(4);
    for (const article of articles) {
      // The product update note is a short article; the guides are long.
      expect(article.wordCount, article.slug).toBeGreaterThanOrEqual(article.slug === "whats-new-in-the-molecule-kit" ? 1000 : 1500);
      expect(article.sections.length).toBeGreaterThanOrEqual(6);
      expect(new Set(article.sections.map((section) => section.id)).size).toBe(article.sections.length);
      expect(article.sections.every((section) => section.id && section.body)).toBe(true);
    }
  });

  it("lists every article in one grid with a filter chip per category and preserves publication dates", async () => {
    const html = renderToStaticMarkup(await ArticlesPage({ params: Promise.resolve({ locale: "en" }) }));
    expect(html).toContain('aria-label="Article categories"');
    expect(html).not.toContain("in-depth articles");
    for (const category of articleCategories) {
      expect(html).toMatch(new RegExp(`<button type="button" aria-pressed="false">${category.name}<span>\\d+</span></button>`));
      expect(html).not.toContain(`id="${category.id}-title"`);
    }
    for (const article of articles) {
      expect(html).toContain(`/en/articles/${article.slug}`);
      expect(article.publishedAt).toBe(article.slug === environmentalArticle ? "2026-12-05" : article.slug === updateNote ? "2026-12-21" : thirdWave.has(article.slug) ? "2026-10-04" : secondWave.has(article.slug) ? "2026-09-27" : article.category === "AI in Education" ? "2026-09-25" : "2026-09-26");
      expect(articleJsonLd(article).articleSection).toBe(article.category);
    }
  });

  it("links only to published articles and visible simulations, with backlinks", () => {
    for (const article of articles) {
      for (const slug of article.relatedSlugs) expect(getArticle(slug), slug).toBeDefined();
      for (const slug of article.simulationSlugs) {
        expect(getSimulationCard(slug), slug).toBeDefined();
        expect(isVisibleSubjectSlug(getSubjectForSimulation(slug)!.slug)).toBe(true);
        expect(getArticlesForSimulation(slug).map((related) => related.slug)).toContain(article.slug);
      }
      // A link may target a section of the page (for example #guide); the slug is the path before it.
      for (const [, type, slug] of article.body.matchAll(/\]\(\/en\/(articles|simulations)\/([^)#]+)(?:#[^)]*)?\)/g)) {
        expect(type === "articles" ? getArticle(slug) : getSimulationCard(slug), slug).toBeDefined();
      }
    }
  });

  it("uses matching canonical URLs, dates and article structured data", async () => {
    for (const article of articles) {
      const metadata = await generateMetadata({ params: Promise.resolve({ locale: "en", slug: article.slug }) });
      const structured = articleJsonLd(article);
      expect(metadata.alternates?.canonical).toBe(structured.url);
      expect(metadata.title).toEqual({ absolute: brandedTitle("seoTitle" in article ? article.seoTitle : article.title) });
      expect((metadata.title as { absolute: string }).absolute.length).toBeLessThanOrEqual(70);
      expect(structured.headline).toBe(article.title);
      expect(structured.datePublished).toBe(article.publishedAt);
      expect(structured.dateModified).toBe(article.updatedAt);
      expect(structured.citation.length).toBeGreaterThan(0);
      expect(Object.keys(metadata.alternates!.languages!)).toEqual(["en", "x-default"]);
      const image = articleImages[article.slug];
      expect(metadata.openGraph).toMatchObject({ type: "article", images: [{ url: `${siteUrl}${articleShareImagePath(image.socialSrc)}`, type: "image/jpeg", width: 1200, height: 630, alt: image.alt }] });
      expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: [{ url: `${siteUrl}${articleShareImagePath(image.socialSrc)}`, alt: image.alt }] });
      expect(structured.image[0]).toMatchObject({ contentUrl: `${siteUrl}${image.src}`, thumbnailUrl: `${siteUrl}${image.smallSrc}`, width: 1200, height: 800, encodingFormat: "image/webp", creditText: "LearnerKits", representativeOfPage: true });
      expect(metadata.robots).toMatchObject({ index: true, follow: true, googleBot: { "max-image-preview": "large" } });
    }
  });

  it("lists only English article URLs in the sitemap and discovery file", async () => {
    const entries = sitemap().filter((entry) => entry.url.includes("/articles"));
    const guide = await (await GET()).text();
    expect(entries).toHaveLength(20);
    for (const article of articles) {
      const url = localizedUrl("en", `/articles/${article.slug}`);
      expect(entries.find((entry) => entry.url === url)?.lastModified).toBe(article.updatedAt);
      expect(entries.find((entry) => entry.url === url)?.images).toContain(`${siteUrl}${articleImages[article.slug].src}`);
      expect(guide).toContain(url);
    }
    expect(entries.every((entry) => entry.url.includes("/en/articles"))).toBe(true);
  });

  it("ships distinct, compressed WebP files with the dimensions advertised in HTML and social metadata", async () => {
    expect(new Set(Object.values(articleImages).map((image) => image.src)).size).toBe(19);
    for (const image of Object.values(articleImages)) {
      for (const [src, width, height] of [[image.src, image.width, image.height], [image.smallSrc, 640, 427], [image.socialSrc, 1200, 630]] as const) {
        const file = join(process.cwd(), "public", src);
        const bytes = readFileSync(file);
        expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
        expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
        expect(statSync(file).size).toBeLessThan(200 * 1024);
        const actual = await sharp(bytes).metadata();
        expect(actual.format, src).toBe("webp");
        expect([actual.width, actual.height], src).toEqual([width, height]);
      }
    }
  });

  it("renders registered explanatory figures and includes them in schema and the image sitemap", async () => {
    const entries = sitemap();
    const used = new Set<string>();
    for (const article of articles) {
      const markers = [...article.body.matchAll(/^:::figure (.+)$/gm)].map((match) => match[1].trim());
      for (const id of markers) expect(getArticleFigure(id), `${article.slug}: ${id}`).toBeDefined();
      expect(article.figures).toHaveLength(new Set(markers).size);
      const html = renderToStaticMarkup(await ArticlePage({ params: Promise.resolve({ locale: "en", slug: article.slug }) }));
      expect(html).not.toContain(":::figure");
      for (const figure of article.figures) {
        used.add(figure.id);
        expect(html).toContain(`src="${figure.src}"`);
        expect(html).toContain(`href="${figure.src}"`);
        expect(html).toContain(`width="1200" height="900"`);
        expect(articleJsonLd(article).image.some((image) => image.contentUrl === `${siteUrl}${figure.src}`)).toBe(true);
        expect(entries.find((entry) => entry.url === localizedUrl("en", `/articles/${article.slug}`))?.images).toContain(`${siteUrl}${figure.src}`);
        for (const src of [figure.src, figure.smallSrc]) {
          const file = join(process.cwd(), "public", src);
          expect(readFileSync(file).toString("ascii", 8, 12)).toBe("WEBP");
          expect(statSync(file).size).toBeLessThan(100 * 1024);
        }
      }
    }
    expect(used.size).toBe(Object.keys(articleFigures).length);
    expect(getArticleFigure("__proto__")).toBeUndefined();
    expect(renderToStaticMarkup(<ArticleBody body=":::figure missing" />)).toBe("");
  });

  it("renders content, sources, headings and answer disclosures without client JavaScript", async () => {
    for (const article of articles) {
      const html = renderToStaticMarkup(await ArticlePage({ params: Promise.resolve({ locale: "en", slug: article.slug }) }));
      expect(html.match(/<h1>/g)).toHaveLength(1);
      for (const section of article.sections) expect(html).toContain(`id="${section.id}"`);
      expect(html).toContain("https://openstax.org/");
      expect(html).toContain('type="application/ld+json"');
      expect(html).not.toContain(":::answer");
      if (article.slug === "use-ai-to-create-science-practice-questions") expect(html.match(/<details>/g)).toHaveLength(5);
    }
  });

  it("does not render raw HTML or unsafe link protocols", () => {
    const html = renderToStaticMarkup(<ArticleBody body={'<script>alert(1)</script> [unsafe](javascript:alert) [safe](/en/articles)'} />);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('href="/en/articles"');
  });

  it("returns not found for unknown articles and untranslated URLs", async () => {
    for (const params of [{ locale: "en", slug: "missing" }, { locale: "fr", slug: articles[0].slug }]) {
      await expect(ArticlePage({ params: Promise.resolve(params) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    }
  });
});
