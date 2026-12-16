ALTER TABLE "SecurityAuditLog" ADD COLUMN "targetType" TEXT, ADD COLUMN "targetId" TEXT, ADD COLUMN "reason" TEXT, ADD COLUMN "beforeStatus" TEXT, ADD COLUMN "afterStatus" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN "rejectionReason" TEXT, ADD COLUMN "processedAt" TIMESTAMP(3);
CREATE INDEX "SecurityAuditLog_targetType_targetId_idx" ON "SecurityAuditLog"("targetType", "targetId");
