/**
 * Build brief, Phase 2, step 1: CSV/text paste ingestion first, format
 * "date, merchant, amount" per line (matching the prototype). Auto-category
 * by merchant keyword, same keyword table the prototype used, seeded in
 * src/lib/categories.ts. No AI involved — this is pattern matching on
 * merchant text, cheap and auditable, same reasoning as recommend.ts.
 */

import { CATEGORY_KEYWORDS, type CategoryId } from "@/lib/categories";

export interface ParsedLine {
  date: string; // ISO yyyy-mm-dd
  merchant: string;
  amount: number;
  category: CategoryId;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

function categorize(merchant: string): CategoryId {
  for (const [cat, re] of Object.entries(CATEGORY_KEYWORDS) as [CategoryId, RegExp][]) {
    if (cat === "offline" || cat === "intl") continue; // fallbacks, checked last
    if (re.test(merchant)) return cat;
  }
  return "offline";
}

export function parseStatementText(raw: string): {
  lines: ParsedLine[];
  skipped: number;
} {
  const rows = raw.split(/\r?\n/);
  const lines: ParsedLine[] = [];
  let skipped = 0;

  for (const row of rows) {
    if (!row.trim()) continue;
    const fields = row.split(",");
    if (fields.length < 3 || !DATE_RE.test(fields[0].trim())) {
      skipped++;
      continue;
    }
    const date = fields[0].trim();
    const amountRaw = fields[fields.length - 1].replace(/[^\d.]/g, "");
    const amount = parseFloat(amountRaw);
    const merchant = fields.slice(1, -1).join(",").trim();
    if (!(amount > 0) || !merchant) {
      skipped++;
      continue;
    }
    lines.push({ date, merchant, amount, category: categorize(merchant) });
  }

  return { lines, skipped };
}
