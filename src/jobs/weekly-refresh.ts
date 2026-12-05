/**
 * Weekly refresh job (build brief Phase 3, step 1). Not triggered by
 * anything in this scaffold — schedule it yourself, same options as
 * daily-alerts.ts (see README "Scheduling the background jobs").
 *
 * Run directly with: npx tsx src/jobs/weekly-refresh.ts
 */

import { prisma } from "@/lib/db/client";
import { refreshCard } from "@/lib/cardRefresh";

async function run() {
  const cards = await prisma.card.findMany();
  for (const card of cards) {
    try {
      const summary = await refreshCard(card.id);
      console.log(
        `${card.name}: ${summary.proposed} change(s) proposed, ${summary.unchanged} unchanged. Source: ${summary.sourceUrl}`
      );
    } catch (err: any) {
      console.error(`${card.name}: refresh failed — ${err.message}`);
    }
  }
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
