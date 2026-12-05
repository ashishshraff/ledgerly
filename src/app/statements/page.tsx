"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

interface CardOption {
  id: string;
  name: string;
}

interface Summary {
  total: number;
  transactionCount: number;
  byCategory: Record<string, number>;
  byMonth: Record<string, number>;
  milestoneProgress: {
    cardId: string;
    cardName: string;
    milestones: {
      benefitText: string;
      spendThreshold: number;
      spent: number;
      percent: number;
      unlocked: boolean;
    }[];
  }[];
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const SAMPLE_MERCHANTS: [string, number][] = [
  ["Swiggy", 1800],
  ["BookMyShow", 900],
  ["Amazon", 3200],
  ["Apollo Pharmacy", 1100],
  ["Indian Oil Petrol", 2500],
  ["BigBasket", 2800],
  ["Bescom Electric", 1700],
  ["MakeMyTrip", 6500],
];

function inr(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export default function StatementsPage() {
  const [cards, setCards] = useState<CardOption[]>([]);
  const [cardId, setCardId] = useState("");
  const [paste, setPaste] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadCards() {
    const res = await fetch("/api/cards");
    const data = await res.json();
    setCards(data);
    if (data[0]) setCardId(data[0].id);
  }

  async function loadSummary() {
    const res = await fetch("/api/statements/summary");
    setSummary(await res.json());
  }

  useEffect(() => {
    loadCards();
    loadSummary();
  }, []);

  async function addText(text: string, targetCardId: string) {
    if (!targetCardId) return;
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: targetCardId, text }),
    });
    const data = await res.json();
    setStatus(`Added ${data.added} transactions${data.skipped ? `, skipped ${data.skipped} unreadable lines` : ""}.`);
    loadSummary();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await addText(text, cardId);
  }

  async function loadSampleYear() {
    await fetch("/api/transactions", { method: "DELETE" });
    for (const card of cards.slice(0, 3)) {
      const lines: string[] = [];
      for (let month = 1; month <= 12; month++) {
        SAMPLE_MERCHANTS.forEach(([merchant, base], j) => {
          const day = 1 + (j % 27);
          const amount = Math.round(base * (0.7 + ((month * 7 + j * 3) % 6) / 10) * 10) / 10;
          lines.push(`2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}, ${merchant}, ${Math.round(amount)}`);
        });
      }
      await addText(lines.join("\n"), card.id);
    }
    setStatus("Sample year loaded across your first three cards.");
  }

  async function clearAll() {
    await fetch("/api/transactions", { method: "DELETE" });
    setStatus("Statements cleared.");
    loadSummary();
  }

  const categoryEntries = Object.entries(summary?.byCategory ?? {}).sort((a, b) => b[1] - a[1]);
  const maxCategory = categoryEntries[0]?.[1] ?? 1;
  const maxMonth = Math.max(1, ...Object.values(summary?.byMonth ?? {}));

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        Your year in spends.
      </h1>
      <p className="mt-2 max-w-[52ch] text-mute">
        Add statements as lines of date, merchant, amount (2026-03-14, Swiggy, 840).
        See where the money goes and which benefits you've unlocked.
      </p>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <div className="grid grid-cols-2 gap-3 max-[820px]:grid-cols-1">
          <label className="flex flex-col gap-1 text-sm text-mute">
            Card
            <select
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              className="rounded-lg border border-line bg-bg p-2 text-ink"
            >
              {cards.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-mute">
            Statement file (CSV)
            <input ref={fileRef} type="file" accept=".csv,.txt" onChange={onFile} className="rounded-lg border border-line bg-bg p-2" />
          </label>
        </div>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={4}
          placeholder="2026-03-14, Swiggy, 840"
          className="mt-3 w-full rounded-lg border border-line bg-bg p-2 text-ink"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={async () => { await addText(paste, cardId); setPaste(""); }}
            className="rounded-full border border-line px-3 py-1.5 text-sm"
          >
            Add pasted lines
          </button>
          <button onClick={loadSampleYear} className="rounded-full border border-line px-3 py-1.5 text-sm">
            Load sample year
          </button>
          <button onClick={clearAll} className="rounded-full border border-line px-3 py-1.5 text-sm">
            Clear statements
          </button>
        </div>
        {status && <p className="mt-2 text-sm text-mute">{status}</p>}
      </div>

      {!summary || summary.transactionCount === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-panel p-5 text-mute">
          No statements yet. Add lines above, or load the sample year to see how this looks.
        </div>
      ) : (
        <>
          <div className="mt-6 rounded-card border border-line bg-panel p-5">
            <h2 className="mb-3 font-display text-xl font-bold">
              {inr(summary.total)} across {summary.transactionCount} transactions
            </h2>
            {categoryEntries.map(([cat, amount]) => (
              <div key={cat} className="my-2 grid grid-cols-[150px_1fr_90px] items-center gap-3 text-sm">
                <span>{CATEGORY_LABEL[cat] ?? cat}</span>
                <span className="block h-1.5 rounded-full bg-line">
                  <span
                    className="block h-1.5 rounded-full bg-accent"
                    style={{ width: `${(amount / maxCategory) * 100}%` }}
                  />
                </span>
                <span className="text-right">{inr(amount)}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-card border border-line bg-panel p-5">
            <h2 className="mb-3 font-display text-xl font-bold">By month</h2>
            <div className="flex h-36 items-end gap-1.5">
              {MONTH_NAMES.map((name, i) => {
                const amount = summary.byMonth[String(i + 1)] ?? 0;
                return (
                  <div key={name} className="flex flex-1 flex-col items-stretch justify-end text-center text-[11px] text-mute">
                    <div
                      className="mb-1 rounded-t bg-accent"
                      style={{ height: `${(amount / maxMonth) * 100}%`, minHeight: amount ? 2 : 0 }}
                      title={inr(amount)}
                    />
                    {name}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-card border border-line bg-panel p-5">
            <h2 className="mb-3 font-display text-xl font-bold">Benefits you've reached</h2>
            {summary.milestoneProgress.every((c) => c.milestones.length === 0) && (
              <p className="text-sm text-mute">
                No milestones stored yet — approve some from the review queue on the Wallet screen.
              </p>
            )}
            {summary.milestoneProgress.map((c) =>
              c.milestones.length === 0 ? null : (
                <div key={c.cardId} className="mt-3">
                  <h3 className="text-sm font-semibold">{c.cardName}</h3>
                  {c.milestones.map((m, i) => (
                    <div key={i} className="my-1.5 grid grid-cols-[1fr_90px] items-center gap-3 text-sm">
                      <span className="flex items-center gap-2">
                        {m.benefitText}
                        <span className="block h-1.5 flex-1 rounded-full bg-line">
                          <span
                            className="block h-1.5 rounded-full bg-accent"
                            style={{ width: `${m.percent}%` }}
                          />
                        </span>
                      </span>
                      <span className="text-right">
                        {m.unlocked ? (
                          <span className="font-semibold text-good">Unlocked</span>
                        ) : (
                          `${inr(m.spendThreshold - m.spent)} to go`
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </>
      )}
    </main>
  );
}
