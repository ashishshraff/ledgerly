import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";

const Body = z.object({
  title: z.string().min(1).max(140),
  date: z.string(), // ISO date
  cardId: z.string().nullable().optional(),
});

export async function GET() {
  const userId = await currentUserId();
  const reminders = await prisma.reminder.findMany({ where: { userId } });
  return NextResponse.json(reminders);
}

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const reminder = await prisma.reminder.create({
    data: {
      userId,
      title: parsed.data.title,
      date: new Date(parsed.data.date),
      cardId: parsed.data.cardId ?? null,
    },
  });
  return NextResponse.json(reminder, { status: 201 });
}
