/**
 * Shared by card seeding (Phase 1) and the weekly refresh (Phase 3) — both
 * are "look up this card's current terms," they just differ in what
 * happens to the result (seed proposes everything as new; refresh diffs
 * against what's stored). See src/lib/cardRefresh.ts for the diff step.
 */

import { z } from "zod";
import type { Card } from "@prisma/client";
import { searchWeb, fetchPage } from "@/lib/search/fetch";
import { complete } from "@/lib/llm/gateway";
import { CATEGORIES } from "@/lib/categories";

const categoryIds = CATEGORIES.map((c) => c.id) as [string, ...string[]];

export const CardTermsSchema = z.object({
  rewardRates: z.array(
    z.object({
      category: z.enum(categoryIds),
      ratePercent: z.number(),
      monthlyCapAmount: z.number().nullable(),
      exclusionNote: z.string().nullable(),
    })
  ),
  milestones: z.array(
    z.object({
      spendThreshold: z.number(),
      period: z.enum(["monthly", "quarterly", "annual"]),
      benefitText: z.string(),
    })
  ),
  annualFee: z.number().nullable(),
  feeWaiverSpendThreshold: z.number().nullable(),
});

export type CardTerms = z.infer<typeof CardTermsSchema>;

export interface ExtractionResult {
  sourceUrl: string;
  fetchedAt: string;
  terms: CardTerms;
}

export async function extractCurrentCardTerms(card: Card): Promise<ExtractionResult> {
  const hits = await searchWeb(
    `${card.bank} ${card.name} credit card reward points benefits terms`
  );
  const officialHit =
    hits.find((h) => h.url.includes(card.bank.toLowerCase().replace(/\s+/g, ""))) ?? hits[0];
  if (!officialHit) {
    throw new Error("No search results found for this card.");
  }

  const page = await fetchPage(officialHit.url);

  const prompt = `Extract this Indian credit card's current reward rates per spend category, milestones, annual fee, and fee-waiver spend threshold from the page text below. Categories to map spend into: ${CATEGORIES.map((c) => c.id).join(", ")}. If a category isn't mentioned, omit it rather than guessing a rate. Respond with JSON only, matching this shape: { rewardRates: [{ category, ratePercent, monthlyCapAmount, exclusionNote }], milestones: [{ spendThreshold, period, benefitText }], annualFee, feeWaiverSpendThreshold }.

Card: ${card.bank} ${card.name}
Source: ${page.url}

Page text:
${page.text.slice(0, 12000)}`;

  const { data } = await complete(prompt, { schema: CardTermsSchema, maxTokens: 1500 });

  return { sourceUrl: page.url, fetchedAt: page.fetchedAt, terms: data! };
}
