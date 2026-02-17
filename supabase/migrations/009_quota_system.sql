-- Add quota tracking fields to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS quota_used int NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS quota_reset_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bonus_quota int NOT NULL DEFAULT 0;

-- Add order_type and quota_amount to orders for quota pack purchases
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS order_type text NOT NULL DEFAULT 'plan';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS quota_amount int;

-- Make plan_tier nullable (quota pack orders don't have a tier)
ALTER TABLE public.orders ALTER COLUMN plan_tier DROP NOT NULL;

-- Update plan_tier check to allow NULL
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_plan_tier_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_plan_tier_check
  CHECK (plan_tier IS NULL OR plan_tier IN ('basic', 'pro', 'enterprise'));
