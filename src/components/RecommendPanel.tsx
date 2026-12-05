"use client";

import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";

interface Result {
  cardId: string;
  cardName: string;
  bank: string;
  ratePercent: number;
  value: number;
  capRemaining: number | null;
  exclusionNote: string | null;
  confidence: "verified" | "unverified" | "stale";
}

function inr(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export default function RecommendPanel() {
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [amount, setAmount] = useState(5000);
  const [results, setResults] = useState<Result[]>([]);
  const [unrated, setUnrated] = useState<{ cardName: string }[]>([]);
  const [loading, setLoading] = useState(false);

  async function fetchResults(nextAmount: number, nextCategory: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: nextAmount, category: nextCategory }),
      });
      const data = await res.json();
      if (res.ok) {
        setResults(data.results);
        setUnrated(data.unrated);
      }
    } finally {
      setLoading(false);
    }
  }

  function onCategory(id: string) {
    setCategory(id);
    fetchResults(amount, id);
  }

  function onAmount(v: number) {
    setAmount(v);
    fetchResults(v, category);
  }

  return (
    <div className="rounded-card border border-line bg-panel p-5">
      <h2 className="mb-3 font-display text-xl font-bold">Which card for this purchase?</h2>
      <div className="mb-3 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => onCategory(c.id)}
            className={`rounded-full border border-line px-3 py-1.5 text-sm ${
              c.id === category ? "bg-ink text-bg" : ""
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mb-4 flex items-baseline gap-1 border-b-2 border-line pb-2">
        <span className="font-display text-2xl font-semibold text-mute">₹</span>
        <input
          type="number"
          value={amount}
          onChange={(e) => onAmount(Number(e.target.value) || 0)}
          className="w-full bg-transparent font-display text-4xl font-extrabold outline-none"
        />
      </div>

      {loading && <p className="text-sm text-mute">Calculating…</p>}

      {!loading &&
        results.map((r, i) => (
          <div
            key={r.cardId}
            className={`flex items-center justify-between gap-3 border-t border-line py-2 ${
              i === 0 ? "border-t-0" : ""
            }`}
          >
            <div>
              <p className={i === 0 ? "text-lg font-bold" : "font-semibold"}>
                {r.cardName}
              </p>
              <small className="text-mute">
                {r.exclusionNote ?? `${r.ratePercent}% back`}
                {r.confidence !== "verified" ? " · unverified" : ""}
                {r.capRemaining != null ? ` · ₹${r.capRemaining.toLocaleString("en-IN")} cap left` : ""}
              </small>
            </div>
            <div className={i === 0 ? "font-display text-3xl font-extrabold text-accent" : "font-display text-xl font-extrabold"}>
              {inr(r.value)}
            </div>
          </div>
        ))}

      {!loading && results.length === 0 && unrated.length > 0 && (
        <p className="text-sm text-mute">
          None of your cards have a looked-up rate for this category yet. Visit the
          Wallet screen and re-check terms for: {unrated.map((u) => u.cardName).join(", ")}.
        </p>
      )}
    </div>
  );
}
