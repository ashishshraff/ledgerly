import { NextRequest, NextResponse } from "next/server";
import { resolve } from "@/lib/reviewQueue";
import { z } from "zod";

const Body = z.object({ approve: z.boolean() });

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  await resolve(params.id, parsed.data.approve);
  return NextResponse.json({ ok: true });
}
