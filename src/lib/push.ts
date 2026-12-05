/**
 * Thin wrapper around the `web-push` library. Used by the daily cron job
 * (src/jobs/daily-alerts.ts) to deliver bill-due and offer-expiry alerts.
 * Email fallback (build brief Phase 2, step 4) is not wired up yet — see
 * the TODO below.
 */

import webpush from "web-push";
import { prisma } from "@/lib/db/client";

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    throw new Error("VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set in .env.");
  }
  webpush.setVapidDetails(
    `mailto:${process.env.APP_USER_EMAIL || "you@example.com"}`,
    publicKey,
    privateKey
  );
  configured = true;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  ensureConfigured();
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  const results = await Promise.allSettled(
    subs.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload)
      )
    )
  );

  // A 410 Gone means the subscription is dead (browser data cleared,
  // uninstalled, etc.) — clean those up so future sends don't keep failing.
  await Promise.all(
    results.map((r, i) => {
      if (r.status === "rejected" && (r.reason as any)?.statusCode === 410) {
        return prisma.pushSubscription.delete({ where: { id: subs[i].id } }).catch(() => {});
      }
      return Promise.resolve();
    })
  );

  // TODO (Phase 2, step 4): fall back to email when a user has no active
  // push subscriptions, per the brief's "push as primary, email as fallback."
  return results;
}
