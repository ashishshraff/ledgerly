import { z } from "zod";
import { CATEGORIES } from "@/lib/categories";

const categoryIds = CATEGORIES.map((c) => c.id) as [string, ...string[]];

export const RewardRateInput = z.object({
  category: z.enum(categoryIds),
  ratePercent: z.number().min(0).max(20),
  monthlyCapAmount: z.number().int().positive().nullable().optional(),
  exclusionNote: z.string().max(280).nullable().optional(),
  sourceUrl: z.string().url().nullable().optional(),
  // Manual entry (by the user) is trusted as verified immediately. Anything
  // written by an automated job must go through ReviewQueueItem instead of
  // this schema's confidence field — see src/lib/reviewQueue.ts.
  confidence: z.enum(["verified", "unverified", "stale"]).default("verified"),
});

export const MilestoneInput = z.object({
  spendThreshold: z.number().int().positive(),
  period: z.enum(["monthly", "quarterly", "annual"]),
  benefitText: z.string().min(1).max(280),
  sourceUrl: z.string().url().nullable().optional(),
});

export const CardInput = z.object({
  name: z.string().min(1).max(80),
  bank: z.string().min(1).max(80),
  last4: z.string().regex(/^\d{4}$/, "last4 must be exactly 4 digits"),
  creditLimit: z.number().int().positive(),
  annualFee: z.number().int().min(0).default(0),
  isLifetimeFree: z.boolean().default(false),
  feeWaiverSpendThreshold: z.number().int().positive().nullable().optional(),
  statementDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  renewalMonth: z.number().int().min(1).max(12).nullable().optional(),
  birthdayBenefitText: z.string().max(280).nullable().optional(),
  rewardRates: z.array(RewardRateInput).default([]),
  milestones: z.array(MilestoneInput).default([]),
});

export type CardInputT = z.infer<typeof CardInput>;

// All fields optional for PATCH; nested rates/milestones are replaced
// wholesale when provided, not merged field-by-field, to keep the API simple.
export const CardUpdateInput = CardInput.partial();
