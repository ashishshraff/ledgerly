import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { getUpcomingAlerts } from "@/lib/alerts";

export async function GET() {
  const userId = await currentUserId();
  const alerts = await getUpcomingAlerts(userId);
  return NextResponse.json(alerts);
}
