/**
 * The actual sync logic, factored out of the API route so the daily cron
 * job (src/jobs/daily-mail-sync.ts) can call the same code. Build brief
 * Phase 2, step 5.
 */

import { prisma } from "@/lib/db/client";
import { fetchAllowlistedEmails } from "@/lib/gmail";
import { extractOffer, matchCardByHint } from "@/lib/offerExtraction";
import { proposeChange } from "@/lib/reviewQueue";

export async function syncGmailOffersForUser(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const cards = await prisma.card.findMany({ where: { userId } });

  const emails = await fetchAllowlistedEmails(userId, user.gmailLastSyncedAt?.toISOString());

  let proposed = 0;
  let skippedDuplicate = 0;

  for (const email of emails) {
    // Dedupe: has this exact email already produced a review item or offer?
    const existing = await prisma.offer.findFirst({ where: { sourceRef: email.id } });
    const existingPending = await prisma.reviewQueueItem.findFirst({
      where: { entityType: "Offer", status: "pending" },
    });
    if (existing || (existingPending && (existingPending.proposedChange as any)?.sourceRef === email.id)) {
      skippedDuplicate++;
      continue;
    }

    const extracted = await extractOffer(email.bodyText, `Gmail: ${email.subject} (${email.from})`);
    const cardId = matchCardByHint(extracted.cardHint, cards);

    await proposeChange(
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
        source: "gmail",
        sourceRef: email.id,
        confidence: extracted.confidence,
      },
      `Extracted from email "${email.subject}" (${email.from}), ${email.date}`
    );
    proposed++;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { gmailLastSyncedAt: new Date() },
  });

  return { fetched: emails.length, proposed, skippedDuplicate };
}
