import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { parseStatementText } from "@/lib/statementParse";

const Body = z.object({
  cardId: z.string(),
  text: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { cardId, text } = parsed.data;

  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card || card.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { lines, skipped } = parseStatementText(text);

  await prisma.transaction.createMany({
    data: lines.map((l) => ({
      cardId,
      date: new Date(l.date),
      merchantRaw: l.merchant,
      amount: Math.round(l.amount),
      category: l.category as any,
      source: "csv_upload",
    })),
  });

  return NextResponse.json({ added: lines.length, skipped });
}

export async function DELETE() {
  const userId = await currentUserId();
  await prisma.transaction.deleteMany({ where: { card: { userId } } });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const userId = await currentUserId();
  const transactions = await prisma.transaction.findMany({
    where: { card: { userId } },
    orderBy: { date: "asc" },
  });
  return NextResponse.json(transactions);
}
