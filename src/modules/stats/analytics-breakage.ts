import "server-only";
import { env, siteUrl } from "@/lib/env";
import { isLiveSite } from "@/lib/live-site";
import { errorInfo } from "@/lib/log";
import { parseWebhookUrl, postWebhookText } from "@/lib/platforms/discord";
import * as repo from "./repository";

// A dead YouTube Analytics login (Google refuses it until someone connects
// again). Each failed attempt is a "demographicsAuthFail" snapshot, value 1
// if that attempt delivered the Discord alert. A reconnect or a successful
// sync starts over: only failures newer than both count.

const METRIC = "demographicsAuthFail";

export type Breakage = { since: Date; lastAttempt: Date; alerted: boolean };

export async function getBreakage(): Promise<Breakage | null> {
  const [connection, success] = await Promise.all([
    repo.findYoutubeConnection(),
    repo.latestSnapshot("youtube", "demographics"),
  ]);
  if (!connection) return null;
  const after =
    success && success.capturedAt > connection.connectedAt ? success.capturedAt : connection.connectedAt;
  const failures = await repo.snapshotsAfter("youtube", METRIC, after);
  if (failures.length === 0) return null;
  return {
    since: failures[0].capturedAt,
    lastAttempt: failures[failures.length - 1].capturedAt,
    alerted: failures.some((f) => f.value === 1),
  };
}

/** Whether the alert went out. Never throws; the webhook URL is never logged. */
async function sendAlert(reason: string): Promise<boolean> {
  const configured = env().ALERT_DISCORD_WEBHOOK_URL;
  if (!configured || !isLiveSite()) return false;
  const webhook = parseWebhookUrl(configured);
  if (!webhook) {
    console.warn("[stats] ALERT_DISCORD_WEBHOOK_URL is not a Discord webhook URL");
    return false;
  }
  try {
    await postWebhookText(
      webhook.url,
      [
        "⚠️ **YouTube Analytics needs to be connected again.**",
        "The media kit's audience numbers have stopped updating.",
        `Reason: ${reason}`,
        `Reconnect: <${siteUrl()}/admin/stats#youtube-analytics>`,
      ].join("\n"),
    );
    return true;
  } catch (error) {
    console.warn("[stats] YouTube Analytics alert failed", errorInfo(error, { message: true }));
    return false;
  }
}

/** Records a failed attempt; alerts once per breakage (retried until delivered). */
export async function recordBreakage(reason: string): Promise<void> {
  const known = await getBreakage();
  const delivered = known?.alerted ? false : await sendAlert(reason);
  await repo.insertSnapshots([{ platform: "youtube", metric: METRIC, value: delivered ? 1 : 0 }]);
}
