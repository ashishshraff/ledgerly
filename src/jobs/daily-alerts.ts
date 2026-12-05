/**
 * Daily alerts job. Not triggered by anything in this scaffold — schedule
 * it yourself (a Vercel cron job hitting an API route that calls this, a
 * Supabase scheduled function, or plain `node`/`tsx` on a cron line). See
 * README "Scheduling the background jobs."
 *
 * Run directly with: npx tsx src/jobs/daily-alerts.ts
 */

import { prisma } from "@/lib/db/client";
import { getUpcomingAlerts, dueForPush } from "@/lib/alerts";
import { sendPushToUser } from "@/lib/push";

async function run() {
  const users = await prisma.user.findMany();
  for (const user of users) {
    const alerts = await getUpcomingAlerts(user.id);
    const toSend = dueForPush(alerts);
    for (const alert of toSend) {
      await sendPushToUser(user.id, {
        title: alert.title,
        body:
          alert.daysUntil === 0
            ? "Due today."
            : `Due in ${alert.daysUntil} day${alert.daysUntil === 1 ? "" : "s"}.`,
        url: alert.kind === "bill_due" ? "/" : "/alerts",
      });
    }
    console.log(`${user.email}: sent ${toSend.length} alert(s).`);
  }
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
