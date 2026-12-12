import type { MetadataRoute } from "next";
import { indexedLocales } from "@/lib/i18n/config";
import { localizedUrl } from "@/lib/seo/metadata";
import { moleculeKitSimSlugs } from "@/lib/seo/molecule-kit-content";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const labs = moleculeKitSimSlugs.map((slug) => `/simulations/${slug}`);
  return indexedLocales.flatMap((locale) =>
    ["/molecule-kit", ...labs, ...(locale === "en" ? ["/molecules"] : [])].map((path) => ({
      url: localizedUrl(locale, path),
    })),
  );
}
