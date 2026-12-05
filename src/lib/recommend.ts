/**
 * Which-card recommender. Build brief, Phase 1, step 2: this must be plain,
 * auditable code, never an LLM call, since it's arithmetic on stored data.
 * The LLM gateway is only used to *populate* CardRewardRate (via the review
 * queue); ranking a purchase against those stored rates is deterministic.
 */

import type { Card, CardRewardRate } from "@prisma/client";
import type { CategoryId } from "@/lib/categories";

export interface CardWithRates extends Card {
  rewardRates: CardRewardRate[];
}

export interface Recommendation {
  cardId: string;
  cardName: string;
  bank: string;
  ratePercent: number;
  value: number; // rupee value of this purchase on this card
  monthlyCapAmount: number | null;
  capRemaining: number | null; // null when there's no cap
  exclusionNote: string | null;
  confidence: "verified" | "unverified" | "stale";
}

/**
 * @param cards the user's cards, each with its rewardRates included
 * @param category the purchase category
 * @param amount the purchase amount in rupees
 * @param spentThisMonthByCard optional map of cardId -> amount already spent
 *   in this category this month, used to net out the monthly cap. Pass {}
 *   until Phase 2's transaction tracking is wired in; recommendations will
 *   then assume the full cap is available, which the UI should disclose.
 */
export function recommendCard(
  cards: CardWithRates[],
  category: CategoryId,
  amount: number,
  spentThisMonthByCard: Record<string, number> = {}
): Recommendation[] {
  const results: Recommendation[] = [];

  for (const card of cards) {
    const rate = card.rewardRates.find((r) => r.category === category);
    if (!rate) continue; // no stored rate for this category yet — surfaced
    // separately as "unknown, needs seeding" by the caller if the list is empty.

    const alreadySpent = spentThisMonthByCard[card.id] ?? 0;
    const fullValue = (amount * rate.ratePercent) / 100;

    let value = fullValue;
    let capRemaining: number | null = null;

    if (rate.monthlyCapAmount != null) {
      capRemaining = Math.max(0, rate.monthlyCapAmount - alreadySpent);
      value = Math.min(fullValue, capRemaining);
    }

    results.push({
      cardId: card.id,
      cardName: card.name,
      bank: card.bank,
      ratePercent: rate.ratePercent,
      value,
      monthlyCapAmount: rate.monthlyCapAmount,
      capRemaining,
      exclusionNote: rate.exclusionNote,
      confidence: rate.confidence,
    });
  }

  return results.sort((a, b) => b.value - a.value);
}
