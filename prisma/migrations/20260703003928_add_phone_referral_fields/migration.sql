-- AlterTable（幂等：字段/索引已存在则跳过，避免在已有这些列的库上重复添加报错）
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "phone_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "referral_code" TEXT;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "referred_by" TEXT;
ALTER TABLE "profiles" ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_phone_key" ON "profiles"("phone");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_referral_code_key" ON "profiles"("referral_code");
