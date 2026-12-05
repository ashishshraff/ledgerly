/**
 * Minimal single-user auth. This is a personal app with exactly one real
 * user, but it will be internet-reachable (for push, Gmail OAuth callbacks,
 * etc.), so it still needs a real gate — see middleware.ts for the
 * password check. This file just resolves "the" user's id for API routes.
 *
 * Upgrade path: swap this for next-auth with a passkey provider without
 * changing any API route, since every route already calls currentUserId()
 * rather than reading a session directly.
 */

import { prisma } from "@/lib/db/client";

let cachedUserId: string | null = null;

export async function currentUserId(): Promise<string> {
  if (cachedUserId) return cachedUserId;

  const email = process.env.APP_USER_EMAIL;
  if (!email) {
    throw new Error("APP_USER_EMAIL is not set in .env.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email },
  });

  cachedUserId = user.id;
  return user.id;
}
