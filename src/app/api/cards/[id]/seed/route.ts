/**
 * Build brief Phase 1, step 3: when a card is added, look up its current
 * terms and propose them into the review queue. Since a brand-new card has
 * no stored rates yet, this is just refreshCard() where every row comes
 * back as "new" — same code path the weekly refresh (Phase 3) uses for
 * existing cards. See src/lib/cardRefresh.ts.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { refreshCard } from "@/lib/cardRefresh";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const userId = await currentUserId();
  const card = await prisma.card.findUnique({ where: { id: params.id } });
  if (!card || card.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const summary = await refreshCard(params.id);
    return NextResponse.json(summary);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
}
