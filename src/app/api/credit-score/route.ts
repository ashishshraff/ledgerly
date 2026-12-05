import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";

const Body = z.object({
  score: z.number().int().min(300).max(900),
  date: z.string(),
  recentEnquiries: z.number().int().min(0).nullable().optional(),
  totalLimit: z.number().int().positive().nullable().optional(),
});

export async function GET() {
  const userId = await currentUserId();
  const entries = await prisma.creditScoreEntry.findMany({
    where: { userId },
    orderBy: { date: "asc" },
  });
  return NextResponse.json(entries);
}

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { score, date, recentEnquiries, totalLimit } = parsed.data;

  const entry = await prisma.creditScoreEntry.create({
    data: { userId, score, date: new Date(date), recentEnquiries, totalLimit },
  });

  // Keep User.creditScore* as a quick-read denormalization of the latest entry.
  await prisma.user.update({
    where: { id: userId },
    data: {
      creditScore: score,
      creditScoreDate: new Date(date),
      recentEnquiries: recentEnquiries ?? undefined,
      totalLimit: totalLimit ?? undefined,
    },
  });

  return NextResponse.json(entry, { status: 201 });
}
