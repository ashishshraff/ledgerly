import { NextResponse } from "next/server";
import { listPending } from "@/lib/reviewQueue";

export async function GET() {
  const items = await listPending();
  return NextResponse.json(items);
}
