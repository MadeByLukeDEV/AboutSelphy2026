import "server-only";
import { env } from "@/lib/env";
import { isLiveSite } from "@/lib/live-site";

/**
 * Whether this process may talk to Discord/Twitch for the schedule. Dev and
 * production share the database -- and with it the webhook and the Twitch
 * login -- so only the live site does (see isLiveSite): a local server would
 * post, ping and create duplicate Twitch segments next to the real one.
 * SCHEDULE_INTEGRATIONS_IN_DEV=true allows it locally, for testing on purpose.
 * (2026-10-05: a local cron run posted a real Discord message.)
 */
export function scheduleIntegrationsActive() {
  return env().SCHEDULE_INTEGRATIONS_IN_DEV || isLiveSite();
}
