import "server-only";
import { unstable_cache } from "next/cache";
import type { Locale } from "@/modules/i18n";
import * as repo from "./repository";

// Read side for the public Impressum, privacy page and footer. Cached under
// the "legal" tag (cleared by the admin save) with the usual fallback.

export const LEGAL_CACHE_TAG = "legal";

const load = unstable_cache(async () => repo.findLegal(), ["legal-settings-v2"], {
  tags: [LEGAL_CACHE_TAG],
  revalidate: 600,
});

type Address = { street: string; postalCode: string; city: string; country: string };

export type PublicImprint = {
  operator: { name: string; email: string; phone: string; address: Address };
  extra: string;
  updatedAt: Date;
};

export type PublicPrivacy = {
  /** The address is null until the Impressum is public: a saved but
   *  unpublished address must never reach the privacy page. */
  controller: { name: string; email: string; address: Address | null };
  text: string;
  updatedAt: Date;
};

type Row = NonNullable<Awaited<ReturnType<typeof load>>>;

const addressOf = ({ street, postalCode, city, country }: Row): Address => ({
  street,
  postalCode,
  city,
  country,
});

/** The published Impressum in one language, or null while unpublished. */
export async function getImprint(locale: Locale): Promise<PublicImprint | null> {
  const row = await load();
  if (!row?.published) return null;
  return {
    operator: { name: row.operatorName, email: row.email, phone: row.phone, address: addressOf(row) },
    extra: locale === "de" ? row.imprintExtraDe : row.imprintExtraEn,
    // unstable_cache round-trips through JSON.
    updatedAt: new Date(row.updatedAt),
  };
}

/** The published privacy policy in one language, or null while unpublished. */
export async function getPrivacy(locale: Locale): Promise<PublicPrivacy | null> {
  const row = await load();
  if (!row?.privacyPublished) return null;
  return {
    controller: {
      name: row.operatorName,
      email: row.email,
      address: row.published ? addressOf(row) : null,
    },
    text: locale === "de" ? row.privacyDe : row.privacyEn,
    updatedAt: new Date(row.updatedAt),
  };
}

/** Which legal pages are live (footer links, form privacy link). */
export async function getPublishedLegalPages() {
  const row = await load();
  return { imprint: Boolean(row?.published), privacy: Boolean(row?.privacyPublished) };
}
