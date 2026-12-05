"use client";

import { useEffect, useState, type FormEvent } from "react";
import CardTile from "@/components/CardTile";
import CardForm from "@/components/CardForm";
import ReviewQueueList from "@/components/ReviewQueueList";
import { CATEGORIES } from "@/lib/categories";

interface CardRow {
  id: string;
  name: string;
  bank: string;
  last4: string;
  creditLimit: number;
  annualFee: number;
  isLifetimeFree: boolean;
  feeWaiverSpendThreshold: number | null;
  statementDay: number;
  dueDay: number;
  rewardRates: { category: string; ratePercent: number; verifiedAt: string | null }[];
  milestones: { benefitText: string; spendThreshold: number }[];
}

export default function WalletPage() {
  const [cards, setCards] = useState<CardRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [reviewKey, setReviewKey] = useState(0);
  const [seeding, setSeeding] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/cards");
    const data = await res.json();
    setCards(data);
    if (!selected && data[0]) setSelected(data[0].id);
  }

  useEffect(() => {
    load();
  }, []);

  async function onCreated(cardId: string) {
    await load();
    setSelected(cardId);
    setSeeding(cardId);
    try {
      await fetch(`/api/cards/${cardId}/seed`, { method: "POST" });
    } catch {
      // Seeding is best-effort from the UI's point of view; the user can
      // still fill in rates manually via a future edit form if this fails.
    } finally {
      setSeeding(null);
      setReviewKey((k) => k + 1);
    }
  }

  const card = cards.find((c) => c.id === selected);

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        Your cards.
      </h1>
      <p className="mt-2 max-w-[46ch] text-mute">
        Tap a card to see its rewards, fees and dates.
      </p>

      <div className="my-6 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
        {cards.map((c, i) => (
          <CardTile
            key={c.id}
            name={c.name}
            bank={c.bank}
            last4={c.last4}
            index={i}
            selected={c.id === selected}
            onClick={() => setSelected(c.id)}
          />
        ))}
      </div>

      {card && (
        <div className="mb-6 rounded-card border border-line bg-panel p-5">
          <h2 className="font-display text-2xl font-bold">{card.name}</h2>
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
            <div>
              <h3 className="text-sm font-semibold text-mute">Rewards by category</h3>
              {CATEGORIES.map((cat) => {
                const r = card.rewardRates.find((x) => x.category === cat.id);
                return (
                  <div key={cat.id} className="flex justify-between border-t border-line py-1 text-sm">
                    <span>{cat.label}</span>
                    <span>{r ? `${r.ratePercent}%` : "Not yet looked up"}</span>
                  </div>
                );
              })}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-mute">Fees and limits</h3>
              <p className="text-sm">
                {card.isLifetimeFree ? "Free for life" : `₹${card.annualFee} + GST`}
              </p>
              <p className="text-sm">Limit: ₹{card.creditLimit.toLocaleString("en-IN")}</p>
              <p className="text-sm">
                Statement on the {card.statementDay}th, due on the {card.dueDay}th
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-mute">Milestones</h3>
              {card.milestones.length === 0 && (
                <p className="text-sm text-mute">Not yet looked up.</p>
              )}
              {card.milestones.map((m, i) => (
                <p key={i} className="text-sm">
                  ₹{m.spendThreshold.toLocaleString("en-IN")}: {m.benefitText}
                </p>
              ))}
            </div>
          </div>
          <button
            onClick={async () => {
              setSeeding(card.id);
              await fetch(`/api/cards/${card.id}/seed`, { method: "POST" });
              setSeeding(null);
              setReviewKey((k) => k + 1);
            }}
            className="mt-4 rounded-lg border border-line px-3 py-2 text-sm"
          >
            {seeding === card.id ? "Looking up current terms…" : "Re-check current terms"}
          </button>
        </div>
      )}

      <div className="mb-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-4 font-display text-xl font-bold">Add a card</h2>
        <CardForm onCreated={onCreated} />
        <p className="mt-3 text-sm text-mute">
          After adding, the expert looks up this card's current reward rates and
          milestones and proposes them below for your approval — nothing goes live
          without it.
        </p>
      </div>

      <OffersInbox onChanged={() => setReviewKey((k) => k + 1)} />

      <div className="rounded-card border border-line bg-panel p-5">
        <h2 className="mb-4 font-display text-xl font-bold">Review queue</h2>
        <ReviewQueueList refreshKey={reviewKey} />
      </div>
    </main>
  );
}

function OffersInbox({ onChanged }: { onChanged: () => void }) {
  const [paste, setPaste] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function syncGmail() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/gmail/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus(
        `Checked ${data.fetched} email(s), proposed ${data.proposed}, skipped ${data.skippedDuplicate} already seen.`
      );
      onChanged();
    } catch (err: any) {
      setStatus(err.message ?? "Gmail sync failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPaste(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!paste.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      await fetch("/api/offers/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: paste }),
      });
      setPaste("");
      setStatus("Parsed and added to the review queue below.");
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-card border border-line bg-panel p-5">
      <h2 className="mb-3 font-display text-xl font-bold">Offers inbox</h2>
      <div className="flex flex-wrap gap-2">
        <a href="/api/gmail/auth" className="rounded-full border border-line px-3 py-1.5 text-sm">
          Connect Gmail
        </a>
        <button
          onClick={syncGmail}
          disabled={busy}
          className="rounded-full border border-line px-3 py-1.5 text-sm disabled:opacity-60"
        >
          {busy ? "Checking…" : "Check for new offers"}
        </button>
      </div>
      <p className="mt-2 text-xs text-mute">
        Only checks the sender domains in GMAIL_ALLOWLISTED_SENDER_DOMAINS, never the whole inbox.
      </p>

      <form onSubmit={submitPaste} className="mt-4">
        <label className="flex flex-col gap-1 text-sm text-mute">
          Or paste an offer (from SMS or the bank app)
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            rows={3}
            placeholder="20% back on Swiggy, up to ₹500, min spend ₹1000, valid till 15 Dec, card ending 2208"
            className="rounded-lg border border-line bg-bg p-2 text-ink"
          />
        </label>
        <button disabled={busy} className="mt-2 rounded-full border border-line px-3 py-1.5 text-sm disabled:opacity-60">
          Parse and add to review queue
        </button>
      </form>
      {status && <p className="mt-2 text-sm text-mute">{status}</p>}
      <p className="mt-3 text-xs text-mute">
        Screenshot upload isn't wired up yet in this scaffold — see the comment
        in src/app/api/offers/manual/route.ts for what it needs.
      </p>
    </div>
  );
}
