"use client";

import { useEffect, useState } from "react";

interface Entry {
  id: string;
  score: number;
  date: string;
  recentEnquiries: number | null;
  totalLimit: number | null;
}

export default function CreditScorePage() {
  const [entries, setEntries] = useState<Entry[]>([]);

  async function load() {
    const res = await fetch("/api/credit-score");
    setEntries(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await fetch("/api/credit-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        score: Number(f.get("score")),
        date: f.get("date"),
        recentEnquiries: f.get("recentEnquiries") ? Number(f.get("recentEnquiries")) : null,
        totalLimit: f.get("totalLimit") ? Number(f.get("totalLimit")) : null,
      }),
    });
    (e.target as HTMLFormElement).reset();
    load();
  }

  const latest = entries.at(-1);
  const min = Math.min(300, ...entries.map((e) => e.score));
  const max = Math.max(900, ...entries.map((e) => e.score));

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        Your credit score.
      </h1>
      <p className="mt-2 max-w-[52ch] text-mute">
        No bureau offers a public API for this, so it's entered by hand. This
        feeds the card radar's eligibility check — see /radar.
      </p>

      {latest && (
        <div className="mt-6 rounded-card border border-line bg-panel p-5">
          <p className="font-display text-5xl font-extrabold text-accent">{latest.score}</p>
          <p className="text-sm text-mute">
            as of {new Date(latest.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            {latest.recentEnquiries != null ? ` · ${latest.recentEnquiries} recent enquiries` : ""}
            {latest.totalLimit != null ? ` · ₹${latest.totalLimit.toLocaleString("en-IN")} total limit` : ""}
          </p>
        </div>
      )}

      {entries.length > 1 && (
        <div className="mt-6 rounded-card border border-line bg-panel p-5">
          <h2 className="mb-3 font-display text-xl font-bold">Trend</h2>
          <div className="flex h-32 items-end gap-1.5">
            {entries.map((e) => (
              <div
                key={e.id}
                className="flex-1 rounded-t bg-accent"
                style={{ height: `${((e.score - min) / Math.max(1, max - min)) * 100}%`, minHeight: 2 }}
                title={`${e.score} on ${new Date(e.date).toLocaleDateString("en-IN")}`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-3 font-display text-xl font-bold">Log an entry</h2>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3 max-[820px]:grid-cols-1">
          <label className="flex flex-col gap-1 text-sm text-mute">
            Score
            <input name="score" type="number" min={300} max={900} required className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-mute">
            Date
            <input name="date" type="date" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-mute">
            Recent hard enquiries (optional)
            <input name="recentEnquiries" type="number" min={0} className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-mute">
            Total credit limit across cards (optional, ₹)
            <input name="totalLimit" type="number" min={0} className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <button className="col-span-2 rounded-lg bg-accent p-3 font-semibold text-accent-ink max-[820px]:col-span-1">
            Log entry
          </button>
        </form>
      </div>
    </main>
  );
}
