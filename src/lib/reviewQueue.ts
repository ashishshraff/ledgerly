/**
 * Every automated write — card seeding, the weekly refresh, offer
 * extraction, the card radar — goes through here, never directly into
 * CardRewardRate / CardMilestone / Offer. See build brief section 2.1.
 * A full review UI is Phase 3; the approve/reject logic below is pulled
 * forward into Phase 1 because card seeding needs somewhere to land.
 */

import { prisma } from "@/lib/db/client";
import type { ReviewEntityType } from "@prisma/client";

export async function proposeChange(
  entityType: ReviewEntityType,
  entityId: string | null,
  proposedChange: unknown,
  reason: string
) {
  return prisma.reviewQueueItem.create({
    data: {
      entityType,
      entityId,
      proposedChange: proposedChange as any,
      reason,
    },
  });
}

export async function listPending() {
  return prisma.reviewQueueItem.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Approving a CardRewardRate or CardMilestone item writes it live (upsert
 * by cardId+category, or create, as appropriate). Approving an Offer item
 * creates the Offer row. Rejecting just marks the item resolved.
 */
export async function resolve(itemId: string, approve: boolean) {
  const item = await prisma.reviewQueueItem.findUniqueOrThrow({
    where: { id: itemId },
  });
  if (item.status !== "pending") {
    throw new Error(`Review item ${itemId} is already ${item.status}.`);
  }

  if (approve) {
    const change = item.proposedChange as any;
    if (item.entityType === "CardRewardRate") {
      await prisma.cardRewardRate.upsert({
        where: {
          cardId_category: { cardId: change.cardId, category: change.category },
        },
        update: {
          ratePercent: change.ratePercent,
          monthlyCapAmount: change.monthlyCapAmount ?? null,
          exclusionNote: change.exclusionNote ?? null,
          sourceUrl: change.sourceUrl ?? null,
          confidence: "verified",
          verifiedAt: new Date(),
        },
        create: {
          cardId: change.cardId,
          category: change.category,
          ratePercent: change.ratePercent,
          monthlyCapAmount: change.monthlyCapAmount ?? null,
          exclusionNote: change.exclusionNote ?? null,
          sourceUrl: change.sourceUrl ?? null,
          confidence: "verified",
          verifiedAt: new Date(),
        },
      });
    } else if (item.entityType === "CardMilestone") {
      if (item.entityId) {
        await prisma.cardMilestone.update({
          where: { id: item.entityId },
          data: { ...change, confidence: "verified", verifiedAt: new Date() },
        });
      } else {
        await prisma.cardMilestone.create({
          data: { ...change, confidence: "verified", verifiedAt: new Date() },
        });
      }
    } else if (item.entityType === "Offer") {
      await prisma.offer.create({ data: change });
    }
  }

  await prisma.reviewQueueItem.update({
    where: { id: itemId },
    data: { status: approve ? "approved" : "rejected", resolvedAt: new Date() },
  });
}
