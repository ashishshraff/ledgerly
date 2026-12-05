/**
 * Build brief, Phase 2, step 2: spend-to-date per card per period against
 * each CardMilestone (and the fee-waiver threshold, treated as an annual
 * milestone). Plain date-range arithmetic, no AI — same reasoning as
 * recommend.ts and dates.ts.
 */

import type { Period } from "@prisma/client";

export function periodStart(period: Period, from = new Date()): Date {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  if (period === "monthly") {
    d.setDate(1);
  } else if (period === "quarterly") {
    const q = Math.floor(d.getMonth() / 3) * 3;
    d.setMonth(q, 1);
  } else {
    d.setMonth(0, 1);
  }
  return d;
}

export interface MilestoneProgress {
  benefitText: string;
  spendThreshold: number;
  period: Period;
  spent: number;
  percent: number; // 0-100, capped
  unlocked: boolean;
}

export function computeMilestoneProgress(
  milestones: { benefitText: string; spendThreshold: number; period: Period }[],
  transactionsForCard: { date: Date; amount: number }[]
): MilestoneProgress[] {
  return milestones.map((m) => {
    const start = periodStart(m.period);
    const spent = transactionsForCard
      .filter((t) => t.date >= start)
      .reduce((sum, t) => sum + t.amount, 0);
    const percent = Math.min(100, Math.round((spent / m.spendThreshold) * 100));
    return {
      benefitText: m.benefitText,
      spendThreshold: m.spendThreshold,
      period: m.period,
      spent,
      percent,
      unlocked: spent >= m.spendThreshold,
    };
  });
}
