import { NextRequest, NextResponse } from "next/server";
import { exchangeCodeForRefreshToken } from "@/lib/gmail";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }
  const userId = await currentUserId();
  const refreshToken = await exchangeCodeForRefreshToken(code);
  await prisma.user.update({
    where: { id: userId },
    data: { gmailRefreshToken: refreshToken },
  });
  return NextResponse.redirect(new URL("/alerts?gmail=connected", req.url));
}
