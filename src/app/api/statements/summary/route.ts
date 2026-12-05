import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { computeMilestoneProgress } from "@/lib/milestoneProgress";

export async function GET() {
  const userId = await currentUserId();

  const cards = await prisma.card.findMany({
    where: { userId },
    include: { milestones: true, transactions: true },
  });

  const byCategory: Record<string, number> = {};
  const byMonth: Record<string, number> = {}; // "1".."12"
  let total = 0;

  for (const card of cards) {
    for (const t of card.transactions) {
      total += t.amount;
      byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
      const month = String(t.date.getUTCMonth() + 1);
      byMonth[month] = (byMonth[month] ?? 0) + t.amount;
    }
  }

  const milestoneProgress = cards.map((card) => ({
    cardId: card.id,
    cardName: card.name,
    milestones: computeMilestoneProgress(
      [
        ...card.milestones,
        // The fee-waiver threshold behaves like an annual milestone even
        // though it isn't stored in CardMilestone.
        ...(card.feeWaiverSpendThreshold
          ? [
              {
                benefitText: "Annual fee waiver",
                spendThreshold: card.feeWaiverSpendThreshold,
                period: "annual" as const,
              },
            ]
          : []),
      ],
      card.transactions.map((t) => ({ date: t.date, amount: t.amount }))
    ),
  }));

  return NextResponse.json({
    total,
    transactionCount: cards.reduce((n, c) => n + c.transactions.length, 0),
    byCategory,
    byMonth,
    milestoneProgress,
  });
}
