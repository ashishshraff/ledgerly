import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { syncGmailOffersForUser } from "@/lib/gmailSync";

export async function POST() {
  const userId = await currentUserId();
  try {
    const result = await syncGmailOffersForUser(userId);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 422 });
  }
}
