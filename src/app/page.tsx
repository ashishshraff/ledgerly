"use client";

import { useEffect, useState } from "react";
import RecommendPanel from "@/components/RecommendPanel";
import { nextOccurrence, daysUntil, formatShortDate } from "@/lib/dates";

interface CardRow {
  id: string;
  name: string;
  dueDay: number;
  feeWaiverSpendThreshold: number | null;
}

export default function TodayPage() {
  const [cards, setCards] = useState<CardRow[]>([]);

  useEffect(() => {
    fetch("/api/cards")
      .then((r) => r.json())
      .then(setCards);
  }, []);

  const dueDates = cards
    .map((c) => {
      const d = nextOccurrence(c.dueDay);
      return { name: c.name, date: d, days: daysUntil(d) };
    })
    .sort((a, b) => a.days - b.days);

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="max-w-[14ch] font-display text-5xl font-extrabold leading-[1.02] max-[820px]:text-4xl">
        What needs you this week.
      </h1>
      <p className="mt-3 max-w-[46ch] text-mute">
        The card to reach for today, and what's coming up on your bills.
      </p>

      <div className="mt-7 grid grid-cols-[1.25fr_1fr] gap-5 max-[820px]:grid-cols-1">
        <RecommendPanel />

        <div className="rounded-card border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-xl font-bold">Coming up</h2>
          {dueDates.length === 0 && (
            <p className="text-sm text-mute">
              Add cards in the Wallet to see their due dates here.
            </p>
          )}
          {dueDates.map((d) => (
            <div key={d.name} className="flex gap-3 border-t border-line py-2 first:border-t-0">
              <div className="w-16 shrink-0 font-display text-sm font-extrabold text-accent">
                {d.days === 0 ? "Today" : `${d.days}d`}
              </div>
              <div>
                <p>Pay {d.name} bill</p>
                <small className="text-mute">Due {formatShortDate(d.date)}</small>
              </div>
            </div>
          ))}
          <p className="mt-4 text-xs text-mute">
            Offer expiries, renewals and birthday-benefit windows join this list
            once Phase 2's alerts engine and Gmail sync are built.
          </p>
        </div>
      </div>
    </main>
  );
}
