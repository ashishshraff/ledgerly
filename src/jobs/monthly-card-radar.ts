/**
 * Monthly card radar job (build brief Phase 3, step 4). Not triggered by
 * anything in this scaffold — same scheduling options as the other jobs,
 * just on a monthly cadence. See README "Scheduling the background jobs."
 *
 * Run directly with: npx tsx src/jobs/monthly-card-radar.ts
 */

import { prisma } from "@/lib/db/client";
import { runCardRadar } from "@/lib/cardRadar";

async function run() {
  const users = await prisma.user.findMany();
  for (const user of users) {
    const created = await runCardRadar(user.id);
    console.log(`${user.email}: ${created} new suggestion(s).`);
  }
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
