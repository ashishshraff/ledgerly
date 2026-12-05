import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const userId = await currentUserId();
  const reminder = await prisma.reminder.findUnique({ where: { id: params.id } });
  if (!reminder || reminder.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.reminder.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
