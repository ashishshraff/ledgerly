"use client";

import { useEffect, useState, type FormEvent } from "react";
import PushOptIn from "@/components/PushOptIn";

interface Alert {
  title: string;
  date: string;
  daysUntil: number;
  kind: "bill_due" | "custom";
  reminderId: string | null;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);

  async function load() {
    const res = await fetch("/api/alerts");
    setAlerts(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function addReminder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: f.get("title"), date: f.get("date") }),
    });
    (e.target as HTMLFormElement).reset();
    load();
  }

  async function removeReminder(id: string) {
    await fetch(`/api/reminders/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        Never miss a due date.
      </h1>
      <p className="mt-2 max-w-[52ch] text-mute">
        Bill reminders follow each card's billing cycle. Add your own for renewals and offers.
      </p>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-3 font-display text-xl font-bold">Upcoming</h2>
        {alerts.length === 0 && <p className="text-sm text-mute">Nothing upcoming yet.</p>}
        {alerts.map((a, i) => (
          <div key={i} className="flex gap-3 border-t border-line py-2 first:border-t-0">
            <div className="w-16 shrink-0 font-display text-sm font-extrabold text-accent">
              {a.daysUntil <= 0 ? "Today" : `${a.daysUntil}d`}
            </div>
            <div className="flex-1">
              <p>{a.title}</p>
              <small className="text-mute">
                {new Date(a.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </small>
            </div>
            {a.kind === "custom" && a.reminderId && (
              <button
                onClick={() => removeReminder(a.reminderId!)}
                className="self-start rounded-full border border-line px-2 py-1 text-xs"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-3 font-display text-xl font-bold">Add a reminder</h2>
        <form onSubmit={addReminder} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-mute">
            What
            <input name="title" required placeholder="Renew Meridian before 15 Jan" className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-mute">
            Date
            <input name="date" type="date" required className="rounded-lg border border-line bg-bg p-2 text-ink" />
          </label>
          <button className="rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink">
            Add reminder
          </button>
        </form>
      </div>

      <div className="mt-6 rounded-card border border-line bg-panel p-5">
        <h2 className="mb-3 font-display text-xl font-bold">Notifications</h2>
        <PushOptIn />
        <p className="mt-3 text-sm text-mute">
          This only enables delivery to this device. The daily job that decides
          *when* to send (src/jobs/daily-alerts.ts) needs to be scheduled — see
          the README — it doesn't run on its own yet.
        </p>
      </div>
    </main>
  );
}
