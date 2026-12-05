import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { recommendCard } from "@/lib/recommend";
import { CATEGORIES } from "@/lib/categories";
import { z } from "zod";

const Body = z.object({
  amount: z.number().positive(),
  category: z.enum(CATEGORIES.map((c) => c.id) as [string, ...string[]]),
});

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { amount, category } = parsed.data;

  const cards = await prisma.card.findMany({
    where: { userId },
    include: { rewardRates: true },
  });

  // Net out this month's spend in this category per card, so a capped
  // reward rate reflects what's actually left. Empty until Phase 2 statement
  // ingestion populates Transaction rows; recommend.ts documents that.
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const spendRows = await prisma.transaction.groupBy({
    by: ["cardId"],
    where: {
      card: { userId },
      category: category as any,
      date: { gte: monthStart },
    },
    _sum: { amount: true },
  });
  const spentThisMonthByCard: Record<string, number> = {};
  for (const row of spendRows) {
    spentThisMonthByCard[row.cardId] = row._sum.amount ?? 0;
  }

  const results = recommendCard(
    cards as any,
    category as any,
    amount,
    spentThisMonthByCard
  );

  return NextResponse.json({
    results,
    unrated: cards
      .filter((c) => !results.some((r) => r.cardId === c.id))
      .map((c) => ({ cardId: c.id, cardName: c.name })),
  });
}
