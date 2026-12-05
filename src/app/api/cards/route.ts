import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { CardInput } from "@/lib/validation/card";
import { currentUserId } from "@/lib/auth";

export async function GET() {
  const userId = await currentUserId();
  const cards = await prisma.card.findMany({
    where: { userId },
    include: { rewardRates: true, milestones: true },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(cards);
}

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const body = await req.json();
  const parsed = CardInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { rewardRates, milestones, ...cardFields } = parsed.data;

  const card = await prisma.card.create({
    data: {
      ...cardFields,
      userId,
      rewardRates: {
        create: rewardRates.map((r) => ({
          ...r,
          verifiedAt: new Date(),
        })),
      },
      milestones: {
        create: milestones.map((m) => ({
          ...m,
          verifiedAt: new Date(),
          confidence: "verified",
        })),
      },
    },
    include: { rewardRates: true, milestones: true },
  });

  return NextResponse.json(card, { status: 201 });
}
