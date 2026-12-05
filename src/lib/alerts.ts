/**
 * Build brief Phase 2, step 3: auto-generate a bill-due reminder per card
 * from its dueDay, and let the user add custom reminders. Plain date math,
 * no AI — same reasoning as dates.ts and recommend.ts. This module is also
 * what the daily cron job (src/jobs/daily-alerts.ts) calls to decide what
 * to push.
 */

import { prisma } from "@/lib/db/client";
import { nextOccurrence, daysUntil } from "@/lib/dates";

export interface UpcomingAlert {
  title: string;
  date: Date;
  daysUntil: number;
  kind: "bill_due" | "custom";
  cardId: string | null;
  reminderId: string | null;
  leadDays: number; // how many days before `date` a push should fire
}

const DEFAULT_LEAD_DAYS = 3;

export async function getUpcomingAlerts(userId: string): Promise<UpcomingAlert[]> {
  const [cards, reminders] = await Promise.all([
    prisma.card.findMany({ where: { userId } }),
    prisma.reminder.findMany({ where: { userId } }),
  ]);

  const billAlerts: UpcomingAlert[] = cards.map((c) => {
    const date = nextOccurrence(c.dueDay);
    return {
      title: `Pay ${c.name} bill`,
      date,
      daysUntil: daysUntil(date),
      kind: "bill_due",
      cardId: c.id,
      reminderId: null,
      leadDays: DEFAULT_LEAD_DAYS,
    };
  });

  const customAlerts: UpcomingAlert[] = reminders.map((r) => ({
    title: r.title,
    date: r.date,
    daysUntil: daysUntil(r.date),
    kind: "custom",
    cardId: r.cardId,
    reminderId: r.id,
    leadDays: DEFAULT_LEAD_DAYS,
  }));

  return [...billAlerts, ...customAlerts].sort((a, b) => a.daysUntil - b.daysUntil);
}

/** Alerts that should fire a push notification today, i.e. daysUntil <= leadDays. */
export function dueForPush(alerts: UpcomingAlert[]): UpcomingAlert[] {
  return alerts.filter((a) => a.daysUntil >= 0 && a.daysUntil <= a.leadDays);
}
