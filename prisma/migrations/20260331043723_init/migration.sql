-- CreateTable
CREATE TABLE "profiles" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "full_name" TEXT,
    "avatar_url" TEXT,
    "plan_tier" TEXT NOT NULL DEFAULT 'free',
    "plan_expires_at" TIMESTAMP(3),
    "quota_used" INTEGER NOT NULL DEFAULT 0,
    "quota_reset_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bonus_quota" INTEGER NOT NULL DEFAULT 0,
    "stripe_customer_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "job_description" TEXT,
    "jd_parsed" JSONB,
    "dimensions" JSONB NOT NULL DEFAULT '[{"key":"education","label":"教育背景"},{"key":"experience","label":"工作经验"},{"key":"skills","label":"技能匹配"},{"key":"projects","label":"项目经历"},{"key":"salary","label":"薪资匹配"},{"key":"culture_fit","label":"文化契合"},{"key":"certifications","label":"证书资质"},{"key":"languages","label":"语言能力"}]',
    "dimension_weights" JSONB NOT NULL DEFAULT '{"education":15,"experience":25,"skills":20,"projects":15,"salary":5,"culture_fit":10,"certifications":5,"languages":5}',
    "jd_enhanced" BOOLEAN NOT NULL DEFAULT false,
    "jd_industry_insights" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidates" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_type" TEXT NOT NULL,
    "raw_text" TEXT,
    "parsed_data" JSONB,
    "ai_scores" JSONB,
    "ai_score_reasons" JSONB,
    "ai_summary" TEXT,
    "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "research_data" JSONB,
    "status" TEXT NOT NULL DEFAULT 'uploading',
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "out_trade_no" TEXT NOT NULL,
    "payjs_order_id" TEXT,
    "order_type" TEXT NOT NULL DEFAULT 'plan',
    "plan_tier" TEXT,
    "months" INTEGER NOT NULL DEFAULT 1,
    "total_fee" INTEGER NOT NULL,
    "quota_amount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "pay_type" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comparisons" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "candidate_ids" TEXT[],
    "weights_snapshot" JSONB NOT NULL,
    "results_snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comparisons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX "profiles_stripe_customer_id_key" ON "profiles"("stripe_customer_id");

-- CreateIndex
CREATE INDEX "projects_user_id_idx" ON "projects"("user_id");

-- CreateIndex
CREATE INDEX "candidates_project_id_idx" ON "candidates"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_out_trade_no_key" ON "orders"("out_trade_no");

-- CreateIndex
CREATE INDEX "orders_user_id_idx" ON "orders"("user_id");

-- CreateIndex
CREATE INDEX "orders_out_trade_no_idx" ON "orders"("out_trade_no");

-- CreateIndex
CREATE INDEX "comparisons_project_id_idx" ON "comparisons"("project_id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
