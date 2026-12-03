import "server-only";
import { z } from "zod";

// Server-side environment, validated once on first use. Lazy on purpose:
// `next build` in Docker runs without runtime env, so validating at module
// load would crash the build (same reason src/lib/prisma.ts is lazy).
// Add every new server env var here instead of reading process.env
// directly. Never put secrets in NEXT_PUBLIC_* -- those ship to the browser.
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/, "lowercase identifier")
    .default("main"),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3002"),

  // Central staff auth (auth.aboutselphy.com). Same values as the auth
  // service; see src/modules/auth/session.ts.
  AUTH_URL: z.url().default("https://auth.aboutselphy.com"),
  AUTH_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  AUTH_DATABASE_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/, "lowercase identifier")
    .default("auth"),
  // Verifies the session cookie's HMAC; BetterAuth requires >= 32 chars.
  BETTER_AUTH_SECRET: z.string().min(32),
  AUTH_COOKIE_PREFIX: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/)
    .default("better-auth"),

  // Platform APIs for the stats sync (src/modules/stats). All optional:
  // without them the sync reports "not configured" and the site still works.
  TWITCH_CLIENT_ID: z.string().min(1).optional(),
  TWITCH_CLIENT_SECRET: z.string().min(1).optional(),
  TWITCH_BROADCASTER_LOGIN: z
    .string()
    .regex(/^[a-zA-Z0-9_]{3,25}$/)
    .default("aboutselphy"),
  YOUTUBE_API_KEY: z.string().min(1).optional(),
  YOUTUBE_CHANNEL_ID: z
    .string()
    .regex(/^UC[A-Za-z0-9_-]{22}$/)
    .default("UCROyDUHpZmACVVPGyQjgyjw"),
  // YouTube Analytics (audience demographics), authorized once by the
  // channel owner via "Connect YouTube" in /admin/stats. Its own OAuth
  // client ("Web application") in the auth service's Google Cloud project,
  // redirect URI <NEXT_PUBLIC_SITE_URL>/api/youtube/callback. All optional:
  // without them the connect button is hidden and the sync step skipped.
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // AES-256-GCM key for the stored refresh token: 32 bytes as 64 hex chars.
  // Changing it makes the stored token unreadable (connect again).
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .regex(/^[a-f0-9]{64}$/, "64 lowercase hex chars (32 bytes)")
    .optional(),
  // Optional Discord webhook for owner alerts (a dead YouTube Analytics
  // login). Use a private channel, not the public schedule one. Checked at
  // use, so a typo can't take the site down.
  ALERT_DISCORD_WEBHOOK_URL: z.string().optional(),
  // Bearer token for POST /api/cron/stats. Plain hex, >= 32 chars. Without it
  // the cron route refuses every request (fails closed).
  CRON_SECRET: z
    .string()
    .regex(/^[a-f0-9]{32,}$/, "plain lowercase hex, at least 32 chars")
    .optional(),

  // Discord/Twitch schedule syncs run only in production by default: dev
  // and production share the database (and so the webhook and the Twitch
  // login), and a dev server would otherwise post, edit and ping too (e.g.
  // a second weekly @livestream post). "true" allows them in dev, for
  // testing on purpose.
  SCHEDULE_INTEGRATIONS_IN_DEV: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  // Cloudflare Turnstile for the inquiry form (src/modules/inquiries). The
  // site key is public (rendered into the page by the server); the secret
  // is only used for siteverify. Without them the form refuses submissions.
  TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  // Hostnames siteverify may report, comma-separated. Default: the host of
  // NEXT_PUBLIC_SITE_URL. Never list localhost in production.
  TURNSTILE_HOSTNAMES: z.string().optional(),

  // Shared Redis, optional (rate limiting; every use fails soft).
  REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
});

const siteUrlSchema = schema.shape.NEXT_PUBLIC_SITE_URL;

// The public site URL alone (no trailing slash), for code that also runs at
// build time -- robots.txt, sitemap.xml, metadata -- where the rest of the
// server env (DATABASE_URL, ...) doesn't exist. NEXT_PUBLIC_SITE_URL is a
// Docker build arg for exactly this reason.
export function siteUrl(): string {
  return siteUrlSchema.parse(process.env.NEXT_PUBLIC_SITE_URL).replace(/\/$/, "");
}

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const result = schema.safeParse(process.env);
    if (!result.success) {
      // Names and reasons only -- never echo the values (they're secrets).
      const problems = result.error.issues
        .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
        .join("\n");
      throw new Error(`Invalid environment variables:\n${problems}`);
    }
    cached = result.data;
  }
  return cached;
}
