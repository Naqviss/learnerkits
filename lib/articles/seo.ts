import type { Metadata } from "next";
import type { Article } from "./index";
import { articleImages } from "./images";
import { articleKind } from "./catalog";
import { brandedTitle, imageRights, localizedMetadata, localizedUrl, siteName, siteUrl } from "@/lib/seo/metadata";
import { articleShareImagePath } from "@/lib/seo/share-card";

export function articleMetadata(article: Article): Metadata {
  const title = "seoTitle" in article ? article.seoTitle : article.title;
  const metadata = localizedMetadata("en", `/articles/${article.slug}`, title, article.description, { type: "article", englishOnly: true });
  const image = articleImages[article.slug];
  return {
    ...metadata,
    title: { absolute: brandedTitle(title) },
    authors: [{ name: siteName, url: localizedUrl("en", "/about") }],
    creator: siteName,
    publisher: siteName,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [localizedUrl("en", "/about")],
      section: article.category,
      images: [{ url: `${siteUrl}${articleShareImagePath(image.socialSrc)}`, type: "image/jpeg", width: 1200, height: 630, alt: image.alt }],
    },
    twitter: { card: "summary_large_image", title, description: article.description, images: [{ url: `${siteUrl}${articleShareImagePath(image.socialSrc)}`, alt: image.alt }] },
  };
}

export function articleJsonLd(article: Article) {
  const url = localizedUrl("en", `/articles/${article.slug}`);
  const image = articleImages[article.slug];
  return {
    "@context": "https://schema.org",
    "@type": articleKind(article) === "News" ? "NewsArticle" : "Article",
    "@id": `${url}#article`,
    headline: article.title,
    description: article.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", name: siteName, url: localizedUrl("en", "/about") },
    publisher: { "@type": "Organization", name: siteName, url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/learnerkits-mark.svg`, width: 622, height: 622 } },
    image: [{
      "@type": "ImageObject", "@id": `${url}#image`,
      name: article.title, url: `${siteUrl}${image.src}`, contentUrl: `${siteUrl}${image.src}`,
      thumbnailUrl: `${siteUrl}${image.smallSrc}`, width: image.width, height: image.height,
      caption: image.caption, description: image.alt, encodingFormat: "image/webp",
      representativeOfPage: true, ...imageRights(),
    }, ...article.figures.map((figure) => ({ "@type": "ImageObject", "@id": `${url}#figure-${figure.id}`, url: `${siteUrl}${figure.src}`, contentUrl: `${siteUrl}${figure.src}`, width: figure.width, height: figure.height, caption: figure.caption, description: figure.alt, encodingFormat: "image/webp", ...imageRights() }))],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: "en",
    isAccessibleForFree: true,
    articleSection: article.category,
    wordCount: article.wordCount,
    audience: { "@type": "Audience", audienceType: article.audience },
    citation: [...new Set([...article.body.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1]))],
    isPartOf: { "@type": "CollectionPage", "@id": localizedUrl("en", "/articles"), name: "Science news and learning articles" },
  };
}
