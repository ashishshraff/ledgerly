import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { runCardRadar } from "@/lib/cardRadar";

export async function GET() {
  const userId = await currentUserId();
  const suggestions = await prisma.cardRadarSuggestion.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(suggestions);
}

export async function POST() {
  const userId = await currentUserId();
  try {
    const created = await runCardRadar(userId);
    return NextResponse.json({ created });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
}
