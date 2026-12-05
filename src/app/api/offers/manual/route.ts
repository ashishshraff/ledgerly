/**
 * Build brief Phase 2, step 6: fallback inputs for offers that never reach
 * email (SMS-only, bank-app-only). Text paste is implemented below.
 *
 * Screenshot upload is NOT implemented in this scaffold: src/lib/llm/
 * gateway.ts's complete() only takes a text prompt today. Wiring up a
 * screenshot means (a) accepting an image upload here, and (b) extending
 * complete() to accept an image block for providers that support vision
 * (all three do), then passing the image straight through instead of
 * OCR'ing it first. Left as a clearly-scoped next step rather than guessed at.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { currentUserId } from "@/lib/auth";
import { extractOffer, matchCardByHint } from "@/lib/offerExtraction";
import { proposeChange } from "@/lib/reviewQueue";

const Body = z.object({ text: z.string().min(1).max(4000) });

export async function POST(req: NextRequest) {
  const userId = await currentUserId();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const cards = await prisma.card.findMany({ where: { userId } });
  const extracted = await extractOffer(parsed.data.text, "Manually pasted by the user");
  const cardId = matchCardByHint(extracted.cardHint, cards);

  const item = await proposeChange(
    "Offer",
    null,
    {
      cardId,
      title: extracted.title,
      benefitText: extracted.benefitText,
      minSpend: extracted.minSpend,
      promoCode: extracted.promoCode,
      validFrom: extracted.validFrom,
      validTo: extracted.validTo,
      isTargeted: extracted.isTargeted,
      source: "manual_paste",
      sourceRef: null,
      confidence: extracted.confidence,
    },
    "Extracted from manually pasted text"
  );

  return NextResponse.json(item, { status: 201 });
}
