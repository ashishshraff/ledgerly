"use client";

import { useState, type FormEvent } from "react";

export interface NewCardFields {
  name: string;
  bank: string;
  last4: string;
  creditLimit: number;
  annualFee: number;
  isLifetimeFree: boolean;
  feeWaiverSpendThreshold: number | null;
  statementDay: number;
  dueDay: number;
  renewalMonth: number | null;
}

export default function CardForm({
  onCreated,
}: {
  onCreated: (cardId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const ltf = f.get("isLifetimeFree") === "on";
    const body: NewCardFields & { rewardRates: []; milestones: [] } = {
      name: String(f.get("name")),
      bank: String(f.get("bank")),
      last4: String(f.get("last4")),
      creditLimit: Number(f.get("creditLimit")),
      annualFee: ltf ? 0 : Number(f.get("annualFee") || 0),
      isLifetimeFree: ltf,
      feeWaiverSpendThreshold: f.get("feeWaiverSpendThreshold")
        ? Number(f.get("feeWaiverSpendThreshold"))
        : null,
      statementDay: Number(f.get("statementDay")),
      dueDay: Number(f.get("dueDay")),
      renewalMonth: f.get("renewalMonth") ? Number(f.get("renewalMonth")) : null,
      rewardRates: [],
      milestones: [],
    };

    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to add card");
      const card = await res.json();
      (e.target as HTMLFormElement).reset();
      onCreated(card.id);
    } catch (err: any) {
      setError(err.message ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3 max-[820px]:grid-cols-1">
      <label className="flex flex-col gap-1 text-sm text-mute">
        Card name
        <input name="name" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Bank
        <input name="bank" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Last 4 digits
        <input name="last4" maxLength={4} pattern="\d{4}" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Credit limit (₹)
        <input name="creditLimit" type="number" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Annual fee (₹)
        <input name="annualFee" type="number" defaultValue={0} className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Fee waived at spend (₹)
        <input name="feeWaiverSpendThreshold" type="number" className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Statement date (day of month)
        <input name="statementDay" type="number" min={1} max={31} required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Payment due date (day of month)
        <input name="dueDay" type="number" min={1} max={31} required className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-mute">
        Renewal month
        <input name="renewalMonth" type="number" min={1} max={12} placeholder="1-12" className="rounded-lg border border-line bg-bg p-2 text-ink" />
      </label>
      <label className="flex flex-row items-center gap-2 self-end text-sm text-mute">
        <input name="isLifetimeFree" type="checkbox" /> Lifetime free
      </label>
      <button
        disabled={busy}
        className="col-span-2 rounded-lg bg-accent p-3 font-semibold text-accent-ink disabled:opacity-60 max-[820px]:col-span-1"
      >
        {busy ? "Adding…" : "Add card and look up its rewards"}
      </button>
      {error && <p className="col-span-2 text-sm text-accent">{error}</p>}
    </form>
  );
}
