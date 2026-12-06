import type { Metadata } from "next";
import { defaultLocale, indexedLocales, isIndexedLocale, locales, type Locale } from "@/lib/i18n/config";
import { brandShareCard, shareCardAlt, shareCardForPath, shareCardPath } from "@/lib/seo/share-card";

// Keep production URLs canonical even when the deployment has not supplied the env var yet.
// Local development can still override this with NEXT_PUBLIC_SITE_URL=http://localhost:3000.
export const publicSiteUrl = "https://www.learnerkits.com";
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "development" ? "https://www.learnerkits.com" : publicSiteUrl)).replace(/\/$/, "");
export const siteName = "LearnerKits";
export const siteSlogan = "Predict. Experiment. Explain.";
// Branded 1200×630 JPEG link preview (see lib/seo/share-card.ts); pages with their own picture override it.
export const defaultOgImage = `${siteUrl}${shareCardPath(brandShareCard.key)}`;

const ogLocales: Record<Locale, string> = {
  en: "en_US",
  es: "es_ES",
  zh: "zh_CN",
  ar: "ar_SA",
  pt: "pt_BR",
  fr: "fr_FR",
  ru: "ru_RU",
  ja: "ja_JP",
  de: "de_DE",
};

export const hreflangCodes: Record<Locale, string> = {
  en: "en", es: "es", zh: "zh-Hans", ar: "ar", pt: "pt", fr: "fr", ru: "ru", ja: "ja", de: "de",
};

export type SeoOptions = {
  keywords?: string[];
  type?: "website" | "article";
  noIndex?: boolean;
  /** Published for visitors and linked internally, but kept out of search results (noindex, follow) and the sitemap. */
  unlisted?: boolean;
  /**
   * Like unlisted, but for Google only: a googlebot noindex tag keeps the page out of Google (recovering
   * from its September 2026 spam-update demotion), while Bing and the engines built on its index may still
   * list it. Also left out of the sitemap, which Google reads; Bing finds these pages through internal links.
   */
  googleUnlisted?: boolean;
  englishOnly?: boolean;
};

// Bing reports titles over 70 characters, and Google truncates long ones. The " · LearnerKits" suffix
// (added by the layout's title template) is kept only when the whole title still fits; otherwise the
// page title stands alone, since Google and Bing show the site name separately anyway.
export const maxTitleLength = 70;
const brandSuffix = ` · ${siteName}`;
export function pageTitle(title: string): string | { absolute: string } {
  return title.length + brandSuffix.length <= maxTitleLength ? title : { absolute: title };
}
// For pages that set an absolute title themselves (articles, lessons): the same rule with an explicit suffix.
export function brandedTitle(title: string) {
  return title.length + brandSuffix.length <= maxTitleLength ? `${title}${brandSuffix}` : title;
}

export function localizedUrl(locale: Locale | string, path: string) {
  const cleanPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  // The bare domain is the canonical English homepage; /en serves the same page and defers to it.
  if (locale === defaultLocale && cleanPath === "") return `${siteUrl}/`;
  return `${siteUrl}/${locale}${cleanPath}`;
}

export function localizedMetadata(
  locale: Locale | string,
  path: string,
  title: string,
  description: string,
  options: SeoOptions = {},
): Metadata {
  const safeLocale = (locales as readonly string[]).includes(locale) ? (locale as Locale) : defaultLocale;
  const canonical = localizedUrl(safeLocale, path);
  // A page in a language that is not open to search engines is unlisted, and hreflang only ever
  // points at indexable language versions.
  const unlisted = options.unlisted || !isIndexedLocale(safeLocale);
  const languages = unlisted || options.googleUnlisted
    ? undefined
    : options.englishOnly
      ? { en: localizedUrl(defaultLocale, path), "x-default": localizedUrl(defaultLocale, path) }
      : Object.fromEntries([
          ...indexedLocales.map((code) => [hreflangCodes[code], localizedUrl(code, path)] as const),
          ["x-default", localizedUrl(defaultLocale, path)] as const,
        ]);
  // English pages get a preview card naming the page (simulation, section); everything else the brand card.
  const card = (safeLocale === defaultLocale ? shareCardForPath(path) : undefined) ?? brandShareCard;
  const shareImage = { url: `${siteUrl}${shareCardPath(card.key)}`, width: 1200, height: 630, type: "image/jpeg", alt: shareCardAlt(card) };
  const alternateLocale = options.englishOnly ? [] : locales.filter((code) => code !== safeLocale).map((code) => ogLocales[code]);

  return {
    title: pageTitle(title),
    description,
    applicationName: siteName,
    category: "education",
    keywords: options.keywords,
    alternates: { canonical, ...(languages ? { languages } : {}) },
    robots: options.noIndex
      ? { index: false, follow: false }
      : unlisted
        ? { index: false, follow: true }
        : options.googleUnlisted
          ? { index: true, follow: true, googleBot: { index: false, follow: true } }
          : {
            index: true,
            follow: true,
            googleBot: {
              index: true,
              follow: true,
              "max-image-preview": "large",
              "max-snippet": -1,
              "max-video-preview": -1,
            },
          },
    openGraph: {
      title,
      description,
      url: canonical,
      type: options.type ?? "website",
      siteName,
      locale: ogLocales[safeLocale],
      alternateLocale,
      images: [shareImage],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: shareImage.url, alt: shareImage.alt }] },
    other: { "content-language": hreflangCodes[safeLocale] },
  };
}

// Rights fields for ImageObject structured data on original LearnerKits images. Google's image
// metadata report (Search Console) checks these; with them, Google Images can show a "Licensable"
// badge that links to how the image may be used and how to ask for wider reuse.
export function imageRights() {
  return {
    creditText: siteName,
    creator: { "@type": "Organization", name: siteName, url: `${siteUrl}/en/about` },
    copyrightNotice: `© ${new Date().getUTCFullYear()} ${siteName}`,
    license: `${siteUrl}/en/terms#content-and-intellectual-property`,
    acquireLicensePage: `${siteUrl}/en/contact`,
  };
}

export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

// Spellings people type when searching for the brand; tells Google they all mean this site.
export const siteAlternateNames = ["Learner Kits", "LearnerKit", "Learner Kit", "learnerkits.com"];

// `name` must be the brand, not the page title: Google reads it for the site name in results
// and for matching brand queries.
export function websiteJsonLd(locale: Locale, description: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: siteName,
        alternateName: siteAlternateNames,
        url: `${siteUrl}/`,
        description,
        inLanguage: hreflangCodes[locale],
        publisher: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: siteName,
        alternateName: siteAlternateNames,
        url: `${siteUrl}/`,
        slogan: siteSlogan,
        logo: `${siteUrl}/learnerkits-mark.svg`,
        description: "A browser-based science learning and teaching toolkit: free interactive simulations and virtual labs, exam-board revision, timed mock exams, and lesson planning and classroom tools for teachers.",
        founder: [
          { "@type": "Person", name: "Shafaq Sheikh", sameAs: "https://www.linkedin.com/in/shafaq-shaikh/" },
          { "@type": "Person", name: "Abbas Haider", sameAs: "https://www.linkedin.com/in/abbashaider-n/" },
          { "@type": "Person", name: "Ali Faraz", sameAs: "https://www.linkedin.com/in/ali-faraz-358162209/" },
        ],
        contactPoint: { "@type": "ContactPoint", contactType: "customer support", url: `${siteUrl}/en/contact` },
      },
    ],
  };
}

export function simulationJsonLd(args: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  subject: string;
  concepts: string[];
  /** The page's answer-first paragraph and its review date, when the page has written content. */
  abstract?: string;
  dateModified?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": ["LearningResource", "SoftwareApplication"],
    name: args.title,
    description: args.description,
    ...(args.abstract ? { abstract: args.abstract } : {}),
    ...(args.dateModified ? { dateModified: args.dateModified } : {}),
    url: localizedUrl(args.locale, args.path),
    inLanguage: hreflangCodes[args.locale],
    isAccessibleForFree: true,
    learningResourceType: "Interactive simulation",
    educationalUse: ["instruction", "practice", "assessment"],
    educationalLevel: "Grades 6–12",
    teaches: args.concepts,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires a modern web browser with JavaScript enabled.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    about: [args.subject, ...args.concepts],
    audience: { "@type": "EducationalAudience", educationalRole: ["student", "teacher"] },
    provider: { "@type": "Organization", name: siteName, url: siteUrl },
  };
}

export function subjectCollectionJsonLd(args: {
  locale: Locale;
  path: string;
  name: string;
  description: string;
  concepts?: string[];
  gradeBand?: string;
  simulations: { name: string; path: string; description: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: args.name,
    description: args.description,
    url: localizedUrl(args.locale, args.path),
    inLanguage: hreflangCodes[args.locale],
    isPartOf: { "@type": "WebSite", "@id": `${siteUrl}/#website`, name: siteName, url: `${siteUrl}/` },
    publisher: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: siteName, url: `${siteUrl}/` },
    isAccessibleForFree: true,
    ...(args.concepts?.length ? { about: args.concepts.map((name) => ({ "@type": "Thing", name })) } : {}),
    ...(args.gradeBand ? { educationalLevel: args.gradeBand } : {}),
    audience: { "@type": "EducationalAudience", educationalRole: ["student", "teacher"] },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: args.simulations.length,
      itemListElement: args.simulations.map((simulation, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "LearningResource",
          name: simulation.name,
          description: simulation.description,
          url: localizedUrl(args.locale, simulation.path),
        },
      })),
    },
  };
}

export function breadcrumbJsonLd(locale: Locale, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: localizedUrl(locale, item.path),
    })),
  };
}

export function faqJsonLd(locale: Locale, items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: hreflangCodes[locale],
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
