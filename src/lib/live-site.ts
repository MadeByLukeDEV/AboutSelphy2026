import "server-only";
import { siteUrl } from "@/lib/env";

/**
 * Whether this process is the live site: its own address is an HTTPS public
 * host. Dev and production share the database, so anything that sends
 * messages must not run from a dev machine. NODE_ENV isn't enough: a local
 * `pnpm build && pnpm start` is "production" too.
 */
export function isLiveSite() {
  let url: URL;
  try {
    url = new URL(siteUrl());
  } catch {
    return false;
  }
  const host = url.hostname;
  const local =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "[::1]" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  return url.protocol === "https:" && !local;
}
