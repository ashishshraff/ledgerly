/**
 * Build brief Phase 3, step 1: re-fetch each card's official terms, diff
 * against what's stored, and write only the differences to the review
 * queue — never overwrite directly, and never re-propose something that
 * hasn't actually changed. If nothing changed, nothing is written, not
 * even a silent `verifiedAt` touch-up, so "every automated write goes
 * through the review queue" stays true without exception.
 */

import { prisma } from "@/lib/db/client";
import { extractCurrentCardTerms, type CardTerms } from "@/lib/cardExtraction";
import { proposeChange } from "@/lib/reviewQueue";

export interface RefreshSummary {
  cardId: string;
  cardName: string;
  sourceUrl: string;
  fetchedAt: string;
  proposed: number;
  unchanged: number;
}

function rateChanged(
  existing: { ratePercent: number; monthlyCapAmount: number | null; exclusionNote: string | null },
  extracted: { ratePercent: number; monthlyCapAmount: number | null; exclusionNote: string | null }
): boolean {
  return (
    existing.ratePercent !== extracted.ratePercent ||
    (existing.monthlyCapAmount ?? null) !== (extracted.monthlyCapAmount ?? null) ||
    (existing.exclusionNote ?? null) !== (extracted.exclusionNote ?? null)
  );
}

export async function refreshCard(cardId: string): Promise<RefreshSummary> {
  const card = await prisma.card.findUniqueOrThrow({
    where: { id: cardId },
    include: { rewardRates: true, milestones: true },
  });

  const { sourceUrl, fetchedAt, terms } = await extractCurrentCardTerms(card);

  let proposed = 0;
  let unchanged = 0;

  // --- Reward rates: matched by category, a real unique key on this table. ---
  for (const extracted of terms.rewardRates) {
    const existing = card.rewardRates.find((r) => r.category === extracted.category);
    if (!existing) {
      await proposeChange(
        "CardRewardRate",
        null,
        { cardId: card.id, sourceUrl, ...extracted },
        `Weekly refresh: no stored rate for ${extracted.category} yet, found on ${sourceUrl}`
      );
      proposed++;
    } else if (rateChanged(existing, extracted)) {
      await proposeChange(
        "CardRewardRate",
        existing.id,
        { cardId: card.id, sourceUrl, ...extracted },
        `Weekly refresh: ${extracted.category} changed from ${existing.ratePercent}% ` +
          `(cap ${existing.monthlyCapAmount ?? "none"}) to ${extracted.ratePercent}% ` +
          `(cap ${extracted.monthlyCapAmount ?? "none"}), per ${sourceUrl}`
      );
      proposed++;
    } else {
      unchanged++;
    }
  }

  // --- Milestones: no natural unique key, so match on (period, threshold)
  // as the closest thing to one. A changed benefitText at the same
  // threshold is treated as an update; a new threshold is treated as new. ---
  for (const extracted of terms.milestones) {
    const existing = card.milestones.find(
      (m) => m.period === extracted.period && m.spendThreshold === extracted.spendThreshold
    );
    if (!existing) {
      await proposeChange(
        "CardMilestone",
        null,
        { cardId: card.id, sourceUrl, ...extracted },
        `Weekly refresh: new milestone found on ${sourceUrl}`
      );
      proposed++;
    } else if (existing.benefitText !== extracted.benefitText) {
      await proposeChange(
        "CardMilestone",
        existing.id,
        { cardId: card.id, sourceUrl, ...extracted },
        `Weekly refresh: milestone benefit changed from "${existing.benefitText}" to ` +
          `"${extracted.benefitText}", per ${sourceUrl}`
      );
      proposed++;
    } else {
      unchanged++;
    }
  }

  // Fee and fee-waiver-threshold changes are surfaced but not auto-typed
  // into the review queue's existing entity types (brief section 7 scopes
  // weekly refresh to CardRewardRate/CardMilestone). Flag loudly instead of
  // silently dropping or silently writing.
  if (
    (terms.annualFee != null && terms.annualFee !== card.annualFee) ||
    (terms.feeWaiverSpendThreshold != null &&
      terms.feeWaiverSpendThreshold !== card.feeWaiverSpendThreshold)
  ) {
    console.warn(
      `[weekly-refresh] ${card.name}: possible fee or fee-waiver change detected on ${sourceUrl} ` +
        `(stored fee ${card.annualFee} vs found ${terms.annualFee}, stored waiver ` +
        `${card.feeWaiverSpendThreshold} vs found ${terms.feeWaiverSpendThreshold}). ` +
        `Not auto-queued — review manually. Consider extending ReviewEntityType if this comes up often.`
    );
  }

  return { cardId: card.id, cardName: card.name, sourceUrl, fetchedAt, proposed, unchanged };
}
