import type { Metadata } from "next";
import { getPathname } from "./navigation";
import { routing, type Locale } from "./routing";

type Href = Parameters<typeof getPathname>[0]["href"];

// canonical + hreflang alternates (de, en, x-default) for a public page.
// Paths are relative; the root layout's metadataBase makes them absolute.
// Every public page's generateMetadata must spread this in -- Next doesn't
// deep-merge `alternates` from the layout.
export function localeAlternates(
  locale: Locale,
  href: Href,
): NonNullable<Metadata["alternates"]> {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    languages[l] = getPathname({ locale: l, href });
  }
  // x-default is the default locale's page, not the unprefixed URL: that one
  // only redirects, and listing it here told Google it was a page of its
  // own ("/" was indexed instead of "/en", Search Console 2026-12-28).
  languages["x-default"] = languages[routing.defaultLocale];

  return {
    canonical: getPathname({ locale, href }),
    languages,
  };
}
