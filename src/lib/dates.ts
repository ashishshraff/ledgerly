// Plain date arithmetic for billing-cycle due dates. Used by the Today
// screen (Phase 1) and the alerts engine (Phase 2) — kept deterministic,
// no AI involved, same reasoning as recommend.ts.

export function nextOccurrence(dayOfMonth: number, from = new Date()): Date {
  const candidate = new Date(from.getFullYear(), from.getMonth(), dayOfMonth);
  candidate.setHours(0, 0, 0, 0);
  const today = new Date(from);
  today.setHours(0, 0, 0, 0);
  if (candidate < today) {
    candidate.setMonth(candidate.getMonth() + 1);
  }
  return candidate;
}

export function daysUntil(date: Date, from = new Date()): number {
  const a = new Date(from);
  a.setHours(0, 0, 0, 0);
  const b = new Date(date);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
