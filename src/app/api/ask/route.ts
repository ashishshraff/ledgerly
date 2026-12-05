/**
 * Build brief, Phase 1, step 4: answer from the user's own stored card
 * data first; fall back to a web-search-grounded LLM call for anything
 * not in the stored data. Every answer must say which it was, with a date.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { complete } from "@/lib/llm/gateway";
import { searchWeb } from "@/lib/search/fetch";

const Body = z.object({ question: z.string().min(1).max(500) });

// Loose signal for "this needs something current, not just my stored
// data" — recency words, or anything about a new/unowned card.
const NEEDS_LIVE_INFO = /\b(current|latest|now|this month|new card|recently|today)\b/i;

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { question } = parsed.data;

  const cards = await prisma.card.findMany({
    where: { userId },
    include: { rewardRates: true, milestones: true },
  });

  const portfolioJson = JSON.stringify(
    cards.map((c) => ({
      name: c.name,
      bank: c.bank,
      annualFee: c.annualFee,
      isLifetimeFree: c.isLifetimeFree,
      feeWaiverSpendThreshold: c.feeWaiverSpendThreshold,
      statementDay: c.statementDay,
      dueDay: c.dueDay,
      birthdayBenefitText: c.birthdayBenefitText,
      rewardRates: c.rewardRates.map((r) => ({
        category: r.category,
        ratePercent: r.ratePercent,
        monthlyCapAmount: r.monthlyCapAmount,
        exclusionNote: r.exclusionNote,
        verifiedAt: r.verifiedAt,
      })),
      milestones: c.milestones.map((m) => ({
        spendThreshold: m.spendThreshold,
        period: m.period,
        benefitText: m.benefitText,
      })),
    }))
  );

  const mostRecentVerification = cards
    .flatMap((c) => c.rewardRates.map((r) => r.verifiedAt))
    .filter(Boolean)
    .sort()
    .at(-1);

  let groundingNote: string;
  let searchContext = "";

  if (NEEDS_LIVE_INFO.test(question)) {
    const hits = await searchWeb(question);
    searchContext = hits
      .slice(0, 3)
      .map((h) => `- ${h.title} (${h.url}): ${h.snippet}`)
      .join("\n");
    groundingNote = `This question needed current information, so a live web search was run just now. Cite it as such.`;
  } else {
    groundingNote = mostRecentVerification
      ? `Answer primarily from the stored card data below, verified as of ${mostRecentVerification}. If the question can't be answered from it, say so plainly rather than guessing.`
      : `No stored card data has been verified yet. Say so, and answer generally if you can, noting that it isn't grounded in this user's own cards yet.`;
  }

  const prompt = `You are a credit card expert for the Indian market, answering about this user's own card portfolio. ${groundingNote}

User's cards (JSON):
${portfolioJson}

${searchContext ? `Live search results:\n${searchContext}\n` : ""}
Question: ${question}

Answer in under 120 words. Lead with a one-sentence verdict, then a few short supporting lines. End with one line stating your source: either "From your stored card data, verified <date>" or "From a live web search just now, see <url>". Never give an answer without that source line.`;

  const { text } = await complete(prompt, { maxTokens: 500 });

  return NextResponse.json({ answer: text });
}
