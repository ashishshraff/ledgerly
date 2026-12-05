"use client";

import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

interface Suggestion {
  id: string;
  cardName: string;
  bank: string;
  category: string;
  reason: string;
  ratePercent: number | null;
  typicalScoreNeeded: number | null;
  verdict: "worth_applying" | "wait" | "informational";
  sourceUrl: string | null;
  createdAt: string;
}

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const VERDICT_LABEL: Record<Suggestion["verdict"], string> = {
  worth_applying: "Worth applying",
  wait: "Wait for now",
  informational: "For your information",
};
const VERDICT_CLASS: Record<Suggestion["verdict"], string> = {
  worth_applying: "text-good",
  wait: "text-accent",
  informational: "text-mute",
};

export default function RadarPage() {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/card-radar");
    setSuggestions(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function run() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/card-radar", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus(
        data.created === 0
          ? "No category gaps found, or no new suggestions this time."
          : `Found ${data.created} new suggestion(s).`
      );
      load();
    } catch (err: any) {
      setStatus(err.message ?? "Card radar failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        New cards worth a look.
      </h1>
      <p className="mt-2 max-w-[52ch] text-mute">
        Checked against the categories where your current cards fall short,
        and against your logged credit score for a realistic "worth applying"
        call.
      </p>

      <button
        onClick={run}
        disabled={busy}
        className="mt-5 rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60"
      >
        {busy ? "Scanning…" : "Scan for new cards"}
      </button>
      {status && <p className="mt-2 text-sm text-mute">{status}</p>}

      <div className="mt-6 flex flex-col gap-3">
        {suggestions.length === 0 && (
          <p className="text-sm text-mute">
            Nothing yet. Run a scan, or add your credit score first for a more
            useful "worth applying" verdict.
          </p>
        )}
        {suggestions.map((s) => (
          <div key={s.id} className="rounded-card border border-line bg-panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-lg font-bold">{s.cardName}</p>
                <p className="text-sm text-mute">{s.bank} · {CATEGORY_LABEL[s.category] ?? s.category}</p>
              </div>
              <span className={`shrink-0 text-sm font-semibold ${VERDICT_CLASS[s.verdict]}`}>
                {VERDICT_LABEL[s.verdict]}
              </span>
            </div>
            <p className="mt-2 text-sm">{s.reason}</p>
            <p className="mt-2 text-xs text-mute">
              {s.ratePercent != null ? `${s.ratePercent}% in this category` : ""}
              {s.typicalScoreNeeded != null ? ` · usually needs ${s.typicalScoreNeeded}+` : ""}
              {s.sourceUrl ? ` · source: ${s.sourceUrl}` : ""}
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
