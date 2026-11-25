-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'PETUGAS', 'NASABAH');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "DepositStatus" AS ENUM ('CONFIRMED', 'VOID');

-- CreateEnum
CREATE TYPE "PickupStatus" AS ENUM ('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELED');

-- CreateEnum
CREATE TYPE "LedgerDirection" AS ENUM ('CREDIT', 'DEBIT');

-- CreateEnum
CREATE TYPE "LedgerRefType" AS ENUM ('DEPOSIT', 'DEPOSIT_VOID');

-- CreateEnum
CREATE TYPE "WasteCategory" AS ENUM ('PLASTIK', 'KERTAS', 'LOGAM', 'KACA', 'ORGANIK', 'LAINNYA');

-- CreateEnum
CREATE TYPE "ActivityCategory" AS ENUM ('SOSIALISASI', 'PENDAMPINGAN', 'PENDATAAN', 'KOORDINASI', 'PELATIHAN', 'LAINNYA');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "role" "Role" NOT NULL DEFAULT 'NASABAH',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "memberCode" TEXT,
    "address" TEXT,
    "rt" TEXT,
    "rw" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balanceGram" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "WasteCategory" NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_prices" (
    "id" TEXT NOT NULL,
    "wasteTypeId" TEXT NOT NULL,
    "pricePerKg" BIGINT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposits" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nasabahId" TEXT NOT NULL,
    "officerId" TEXT NOT NULL,
    "pickupId" TEXT,
    "depositedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalWeightGram" BIGINT NOT NULL,
    "estimatedValue" BIGINT NOT NULL,
    "status" "DepositStatus" NOT NULL DEFAULT 'CONFIRMED',
    "voidReason" TEXT,
    "voidedById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deposits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposit_items" (
    "id" TEXT NOT NULL,
    "depositId" TEXT NOT NULL,
    "wasteTypeId" TEXT NOT NULL,
    "weightGram" BIGINT NOT NULL,
    "unitPricePerKg" BIGINT NOT NULL,
    "estimatedSubtotal" BIGINT NOT NULL,

    CONSTRAINT "deposit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balance_ledger" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "direction" "LedgerDirection" NOT NULL,
    "weightDeltaGram" BIGINT NOT NULL,
    "weightAfterGram" BIGINT NOT NULL,
    "refType" "LedgerRefType" NOT NULL,
    "refId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "balance_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickups" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nasabahId" TEXT NOT NULL,
    "requestedDate" DATE NOT NULL,
    "timeWindow" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "note" TEXT,
    "estimatedWeightGram" BIGINT,
    "status" "PickupStatus" NOT NULL DEFAULT 'PENDING',
    "officerId" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "depositId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pickups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "households" (
    "id" TEXT NOT NULL,
    "headName" TEXT NOT NULL,
    "memberCount" INTEGER NOT NULL DEFAULT 1,
    "address" TEXT NOT NULL,
    "rt" TEXT NOT NULL,
    "rw" TEXT NOT NULL,
    "kelurahan" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "households_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sorting_records" (
    "id" TEXT NOT NULL,
    "householdId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "isSorting" BOOLEAN NOT NULL DEFAULT false,
    "organicGram" BIGINT NOT NULL DEFAULT 0,
    "inorganicGram" BIGINT NOT NULL DEFAULT 0,
    "residueGram" BIGINT NOT NULL DEFAULT 0,
    "recordedById" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sorting_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "category" "ActivityCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER,
    "unit" TEXT,
    "evidenceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_memberCode_key" ON "users"("memberCode");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "member_accounts_userId_key" ON "member_accounts"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "waste_types_code_key" ON "waste_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "waste_types_name_key" ON "waste_types"("name");

-- CreateIndex
CREATE INDEX "waste_types_category_isActive_idx" ON "waste_types"("category", "isActive");

-- CreateIndex
CREATE INDEX "waste_prices_wasteTypeId_effectiveFrom_idx" ON "waste_prices"("wasteTypeId", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "waste_prices_wasteTypeId_effectiveFrom_key" ON "waste_prices"("wasteTypeId", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_code_key" ON "deposits"("code");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_pickupId_key" ON "deposits"("pickupId");

-- CreateIndex
CREATE INDEX "deposits_nasabahId_depositedAt_idx" ON "deposits"("nasabahId", "depositedAt");

-- CreateIndex
CREATE INDEX "deposits_officerId_idx" ON "deposits"("officerId");

-- CreateIndex
CREATE INDEX "deposits_status_idx" ON "deposits"("status");

-- CreateIndex
CREATE INDEX "deposits_depositedAt_idx" ON "deposits"("depositedAt");

-- CreateIndex
CREATE INDEX "deposit_items_wasteTypeId_idx" ON "deposit_items"("wasteTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "deposit_items_depositId_wasteTypeId_key" ON "deposit_items"("depositId", "wasteTypeId");

-- CreateIndex
CREATE INDEX "balance_ledger_accountId_createdAt_idx" ON "balance_ledger"("accountId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "balance_ledger_refType_refId_key" ON "balance_ledger"("refType", "refId");

-- CreateIndex
CREATE UNIQUE INDEX "pickups_code_key" ON "pickups"("code");

-- CreateIndex
CREATE UNIQUE INDEX "pickups_depositId_key" ON "pickups"("depositId");

-- CreateIndex
CREATE INDEX "pickups_nasabahId_status_idx" ON "pickups"("nasabahId", "status");

-- CreateIndex
CREATE INDEX "pickups_status_requestedDate_idx" ON "pickups"("status", "requestedDate");

-- CreateIndex
CREATE INDEX "households_rt_rw_idx" ON "households"("rt", "rw");

-- CreateIndex
CREATE UNIQUE INDEX "households_headName_rt_rw_key" ON "households"("headName", "rt", "rw");

-- CreateIndex
CREATE INDEX "sorting_records_period_idx" ON "sorting_records"("period");

-- CreateIndex
CREATE UNIQUE INDEX "sorting_records_householdId_period_key" ON "sorting_records"("householdId", "period");

-- CreateIndex
CREATE INDEX "activities_userId_date_idx" ON "activities"("userId", "date");

-- CreateIndex
CREATE INDEX "activities_category_date_idx" ON "activities"("category", "date");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_jti_key" ON "refresh_tokens"("jti");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- AddForeignKey
ALTER TABLE "member_accounts" ADD CONSTRAINT "member_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_prices" ADD CONSTRAINT "waste_prices_wasteTypeId_fkey" FOREIGN KEY ("wasteTypeId") REFERENCES "waste_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_nasabahId_fkey" FOREIGN KEY ("nasabahId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_officerId_fkey" FOREIGN KEY ("officerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_pickupId_fkey" FOREIGN KEY ("pickupId") REFERENCES "pickups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposit_items" ADD CONSTRAINT "deposit_items_depositId_fkey" FOREIGN KEY ("depositId") REFERENCES "deposits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposit_items" ADD CONSTRAINT "deposit_items_wasteTypeId_fkey" FOREIGN KEY ("wasteTypeId") REFERENCES "waste_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_ledger" ADD CONSTRAINT "balance_ledger_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "member_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickups" ADD CONSTRAINT "pickups_nasabahId_fkey" FOREIGN KEY ("nasabahId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickups" ADD CONSTRAINT "pickups_officerId_fkey" FOREIGN KEY ("officerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sorting_records" ADD CONSTRAINT "sorting_records_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sorting_records" ADD CONSTRAINT "sorting_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
