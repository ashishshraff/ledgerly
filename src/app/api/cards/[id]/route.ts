import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { CardUpdateInput } from "@/lib/validation/card";
import { currentUserId } from "@/lib/auth";

async function assertOwnership(cardId: string, userId: string) {
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card || card.userId !== userId) return null;
  return card;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = await currentUserId();
  const card = await prisma.card.findUnique({
    where: { id: params.id },
    include: { rewardRates: true, milestones: true },
  });
  if (!card || card.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(card);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = await currentUserId();
  const owned = await assertOwnership(params.id, userId);
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = CardUpdateInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { rewardRates, milestones, ...cardFields } = parsed.data;

  // Nested arrays, when provided, replace wholesale — simplest correct
  // behavior for a form-driven edit screen. A more surgical per-row PATCH
  // can be added later if the UI needs it.
  const card = await prisma.card.update({
    where: { id: params.id },
    data: {
      ...cardFields,
      ...(rewardRates
        ? {
            rewardRates: {
              deleteMany: {},
              create: rewardRates.map((r) => ({ ...r, verifiedAt: new Date() })),
            },
          }
        : {}),
      ...(milestones
        ? {
            milestones: {
              deleteMany: {},
              create: milestones.map((m) => ({
                ...m,
                verifiedAt: new Date(),
                confidence: "verified",
              })),
            },
          }
        : {}),
    },
    include: { rewardRates: true, milestones: true },
  });

  return NextResponse.json(card);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = await currentUserId();
  const owned = await assertOwnership(params.id, userId);
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.card.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
