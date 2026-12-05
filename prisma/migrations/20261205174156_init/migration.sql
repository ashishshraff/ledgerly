-- CreateEnum
CREATE TYPE "Category" AS ENUM ('travel', 'dining', 'entertainment', 'online', 'offline', 'upi', 'groceries', 'fuel', 'utilities', 'healthcare', 'insurance', 'rent', 'gold', 'intl');

-- CreateEnum
CREATE TYPE "Confidence" AS ENUM ('verified', 'unverified', 'stale');

-- CreateEnum
CREATE TYPE "Period" AS ENUM ('monthly', 'quarterly', 'annual');

-- CreateEnum
CREATE TYPE "TransactionSource" AS ENUM ('manual', 'csv_upload', 'statement_pdf');

-- CreateEnum
CREATE TYPE "OfferSource" AS ENUM ('gmail', 'manual_paste', 'screenshot_upload');

-- CreateEnum
CREATE TYPE "ReviewEntityType" AS ENUM ('CardRewardRate', 'CardMilestone', 'Offer');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('push', 'email', 'both');

-- CreateEnum
CREATE TYPE "RadarVerdict" AS ENUM ('worth_applying', 'wait', 'informational');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "creditScore" INTEGER,
    "creditScoreDate" TIMESTAMP(3),
    "recentEnquiries" INTEGER,
    "totalLimit" INTEGER,
    "gmailRefreshToken" TEXT,
    "gmailLastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditScoreEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "recentEnquiries" INTEGER,
    "totalLimit" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditScoreEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CardRadarSuggestion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cardName" TEXT NOT NULL,
    "bank" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "reason" TEXT NOT NULL,
    "ratePercent" DOUBLE PRECISION,
    "typicalScoreNeeded" INTEGER,
    "verdict" "RadarVerdict" NOT NULL,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CardRadarSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Card" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bank" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "creditLimit" INTEGER NOT NULL,
    "annualFee" INTEGER NOT NULL DEFAULT 0,
    "isLifetimeFree" BOOLEAN NOT NULL DEFAULT false,
    "feeWaiverSpendThreshold" INTEGER,
    "statementDay" INTEGER NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "renewalMonth" INTEGER,
    "birthdayBenefitText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CardRewardRate" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "ratePercent" DOUBLE PRECISION NOT NULL,
    "monthlyCapAmount" INTEGER,
    "exclusionNote" TEXT,
    "sourceUrl" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "confidence" "Confidence" NOT NULL DEFAULT 'unverified',

    CONSTRAINT "CardRewardRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CardMilestone" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "spendThreshold" INTEGER NOT NULL,
    "period" "Period" NOT NULL,
    "benefitText" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "confidence" "Confidence" NOT NULL DEFAULT 'unverified',

    CONSTRAINT "CardMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "merchantRaw" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "category" "Category" NOT NULL,
    "source" "TransactionSource" NOT NULL DEFAULT 'manual',

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "cardId" TEXT,
    "title" TEXT NOT NULL,
    "benefitText" TEXT NOT NULL,
    "minSpend" INTEGER,
    "promoCode" TEXT,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "isTargeted" BOOLEAN NOT NULL DEFAULT false,
    "source" "OfferSource" NOT NULL,
    "sourceRef" TEXT,
    "confidence" "Confidence" NOT NULL DEFAULT 'unverified',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cardId" TEXT,
    "title" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "recurrence" TEXT,
    "channel" "ReminderChannel" NOT NULL DEFAULT 'push',

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewQueueItem" (
    "id" TEXT NOT NULL,
    "entityType" "ReviewEntityType" NOT NULL,
    "entityId" TEXT,
    "proposedChange" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ReviewQueueItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "CardRewardRate_cardId_category_key" ON "CardRewardRate"("cardId", "category");

-- AddForeignKey
ALTER TABLE "CreditScoreEntry" ADD CONSTRAINT "CreditScoreEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardRadarSuggestion" ADD CONSTRAINT "CardRadarSuggestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Card" ADD CONSTRAINT "Card_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardRewardRate" ADD CONSTRAINT "CardRewardRate_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardMilestone" ADD CONSTRAINT "CardMilestone_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
