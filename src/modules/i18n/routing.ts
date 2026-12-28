import { defineRouting } from "next-intl/routing";

// Locale-prefixed URLs (/de/..., /en/...) for every public page -- unlike
// the Social app's cookie-only approach, which lets search engines index
// just one language. `/` redirects by NEXT_LOCALE cookie, then
// Accept-Language, then the default. English is the default/x-default
// because sponsors and non-German visitors land on it.
export const routing = defineRouting({
  locales: ["de", "en"],
  defaultLocale: "en",
  localePrefix: "always",
  // No hreflang `Link` header: it always names the unprefixed URL as
  // x-default, which contradicts localeAlternates() (the page heads and the
  // sitemap already carry the hreflang links).
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];
