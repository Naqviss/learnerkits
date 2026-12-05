import { submitContact } from "../lib/contact/submit";
import { createDonationCheckout } from "../lib/donate/checkout";
import { billingConfig, createCheckout, customerPortal, paddleWebhook, type BillingEnv } from "../lib/billing/paddle";
import { handleTutor, type TutorEnv } from "../lib/ai/tutor";
import { handleClassroom } from "../lib/classroom/api";
import { handleAdmin, type AdminEnv } from "../lib/admin/api";
import { publicContent } from "../lib/admin/public-content";
import { supabaseAdmin } from "../lib/server/supabase";
import { defaultLocale, locales, supportedLocales } from "../lib/i18n/config";
import { legacyRedirect } from "../lib/seo/legacy-redirects";

type Env = BillingEnv & TutorEnv & AdminEnv & { ASSETS: { fetch(input: Request | URL | string): Promise<Response> } };

// Cloudflare serves every file in out/ directly, and those requests are free and never count
// toward Worker limits. This Worker only runs when no file matches: the donation, contact, billing, AI, classroom and admin APIs,
// locale-less paths such as /about, and 404s.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Disabled translations have no exported assets. A 301 tells Google and Bing to drop the old
    // URLs (they were being reported as duplicate titles of the English pages) and pass their
    // signals to the English page. The one-day Cache-Control keeps browsers from caching the
    // redirect for good, so a language can still be restored later.
    const requestedLocale = supportedLocales.find((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`));
    if (requestedLocale && !locales.includes(requestedLocale)) {
      const suffix = pathname.slice(requestedLocale.length + 1);
      url.pathname = !suffix || suffix === "/" ? "/" : `/${defaultLocale}${suffix}`;
      return new Response(null, { status: 301, headers: { location: url.toString(), "cache-control": "public, max-age=86400" } });
    }

    if (pathname === "/api/contact") return submitContact(request, env);
    if (pathname === "/api/billing/config") return billingConfig(request, env);
    if (pathname === "/api/billing/checkout") return createCheckout(request, env);
    if (pathname === "/api/billing/portal") return customerPortal(request, env);
    if (pathname === "/api/billing/webhook") return paddleWebhook(request, env);
    if (pathname === "/api/ai/tutor") return handleTutor(request, env);
    if (pathname === "/api/classroom") return handleClassroom(request, env);
    if (pathname === "/api/admin") return handleAdmin(request, env);
    if (pathname === "/api/content") return publicContent(request, supabaseAdmin(env));

    if (pathname === "/api/donate") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
      return createDonationCheckout(request);
    }

    // Retired pages (molecule pages, lab worksheets, public exam-prep lessons) point to their new home.
    const moved = legacyRedirect(pathname);
    if (moved) return new Response(null, { status: 301, headers: { location: new URL(moved, url).toString(), "cache-control": "public, max-age=86400" } });

    const hasLocale = locales.some((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`));
    if (!hasLocale && !pathname.startsWith("/_next") && !pathname.startsWith("/api/") && !pathname.includes(".")) {
      url.pathname = `/${preferredLocale(request)}${pathname}`;
      return Response.redirect(url.toString(), 307);
    }

    // "/404" rather than "/404.html": the assets binding redirects explicit .html paths.
    const page = await env.ASSETS.fetch(new URL("/404", url));
    return new Response(page.body, { status: 404, headers: page.headers });
  },
};

function preferredLocale(request: Request) {
  const remembered = request.headers.get("cookie")?.match(/(?:^|;\s*)science-sim-locale=([^;]+)/)?.[1];
  const accept = request.headers.get("accept-language")?.split(",")[0]?.split("-")[0];
  return locales.find((candidate) => candidate === remembered) ||
    locales.find((candidate) => candidate === accept) ||
    defaultLocale;
}
