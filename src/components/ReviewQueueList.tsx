"use client";

import { useEffect, useState } from "react";

interface ReviewItem {
  id: string;
  entityType: "CardRewardRate" | "CardMilestone" | "Offer";
  proposedChange: any;
  reason: string;
  createdAt: string;
}

export default function ReviewQueueList({ refreshKey }: { refreshKey: number }) {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [cardNames, setCardNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [queueRes, cardsRes] = await Promise.all([
      fetch("/api/review-queue"),
      fetch("/api/cards"),
    ]);
    setItems(await queueRes.json());
    const cards = await cardsRes.json();
    setCardNames(Object.fromEntries(cards.map((c: any) => [c.id, c.name])));
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [refreshKey]);

  async function resolve(id: string, approve: boolean) {
    await fetch(`/api/review-queue/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approve }),
    });
    load();
  }

  if (loading) return <p className="text-sm text-mute">Loading review queue…</p>;
  if (items.length === 0)
    return (
      <p className="text-sm text-mute">
        Nothing pending. Proposed reward rates, milestones and offers will show up here
        for your approval before they go live.
      </p>
    );

  // Grouped by card (build brief Phase 3, step 2). A generic offer with no
  // cardId lands under "General offers."
  const groups: Record<string, ReviewItem[]> = {};
  for (const item of items) {
    const cardId = item.proposedChange?.cardId as string | undefined;
    const key = cardId ? cardNames[cardId] ?? cardId : "General offers";
    (groups[key] ??= []).push(item);
  }

  return (
    <div className="flex flex-col gap-5">
      {Object.entries(groups).map(([cardName, group]) => (
        <div key={cardName}>
          <h3 className="mb-2 text-sm font-semibold text-mute">{cardName}</h3>
          <div className="flex flex-col gap-3">
            {group.map((item) => (
              <div key={item.id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {item.entityType === "CardRewardRate" &&
                        `${item.proposedChange.category}: ${item.proposedChange.ratePercent}%`}
                      {item.entityType === "CardMilestone" && item.proposedChange.benefitText}
                      {item.entityType === "Offer" && item.proposedChange.title}
                    </p>
                    <p className="text-xs text-mute">{item.reason}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => resolve(item.id, true)}
                      className="rounded-lg bg-good px-3 py-1 text-sm font-semibold text-white"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => resolve(item.id, false)}
                      className="rounded-lg border border-line px-3 py-1 text-sm"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
