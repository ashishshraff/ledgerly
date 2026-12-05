/**
 * Build brief Phase 3, step 4. Finds categories where the user's best
 * existing card underperforms, searches for new (especially lifetime-free)
 * cards that close the gap, and checks a typical approval score band
 * against the user's self-reported score before suggesting "worth
 * applying" vs "wait." This never touches the user's own wallet data —
 * see CardRadarSuggestion in the schema, kept separate from ReviewQueueItem.
 */

import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { searchWeb, fetchPage } from "@/lib/search/fetch";
import { complete } from "@/lib/llm/gateway";
import { CATEGORIES, type CategoryId } from "@/lib/categories";

// A category counts as a "gap" if the best rate any owned card offers is
// below this. Deliberately simple and overridable later if it proves wrong
// in practice.
const GAP_THRESHOLD_PERCENT = 3;

const SuggestionSchema = z.object({
  cardName: z.string(),
  bank: z.string(),
  ratePercentForCategory: z.number().nullable(),
  typicalApprovalScore: z.number().nullable(),
  reason: z.string(),
});

export async function findCategoryGaps(userId: string): Promise<CategoryId[]> {
  const cards = await prisma.card.findMany({
    where: { userId },
    include: { rewardRates: true },
  });

  const bestByCategory: Record<string, number> = {};
  for (const card of cards) {
    for (const rate of card.rewardRates) {
      bestByCategory[rate.category] = Math.max(
        bestByCategory[rate.category] ?? 0,
        rate.ratePercent
      );
    }
  }

  return CATEGORIES.map((c) => c.id).filter(
    (id) => (bestByCategory[id] ?? 0) < GAP_THRESHOLD_PERCENT
  );
}

export async function runCardRadar(userId: string): Promise<number> {
  const gaps = await findCategoryGaps(userId);
  if (gaps.length === 0) return 0;

  const scoreEntry = await prisma.creditScoreEntry.findFirst({
    where: { userId },
    orderBy: { date: "desc" },
  });

  let created = 0;

  // Keep this to a handful of categories per run — each one is a search +
  // fetch + LLM call, and the brief's lean-build guidance applies to cost
  // as much as to UI.
  for (const category of gaps.slice(0, 3)) {
    const label = CATEGORIES.find((c) => c.id === category)!.label;
    const hits = await searchWeb(`best lifetime free credit card India ${label} rewards 2026`);
    const hit = hits[0];
    if (!hit) continue;

    const page = await fetchPage(hit.url);
    const prompt = `From the page text below, identify one specific Indian credit card that is strong for "${label}" spending, ideally lifetime-free. Extract: cardName, bank, ratePercentForCategory (its reward rate for this category, or null if unclear), typicalApprovalScore (the CIBIL score band commonly cited for approval, as a single number, or null if not mentioned), and a one-sentence reason. Respond with JSON only.

Page text:
${page.text.slice(0, 8000)}`;

    const { data } = await complete(prompt, { schema: SuggestionSchema, maxTokens: 400 });
    if (!data) continue;

    let verdict: "worth_applying" | "wait" | "informational" = "informational";
    if (scoreEntry && data.typicalApprovalScore != null) {
      verdict = scoreEntry.score >= data.typicalApprovalScore ? "worth_applying" : "wait";
    }

    await prisma.cardRadarSuggestion.create({
      data: {
        userId,
        cardName: data.cardName,
        bank: data.bank,
        category: category as any,
        reason: data.reason,
        ratePercent: data.ratePercentForCategory,
        typicalScoreNeeded: data.typicalApprovalScore,
        verdict,
        sourceUrl: page.url,
      },
    });
    created++;
  }

  return created;
}
