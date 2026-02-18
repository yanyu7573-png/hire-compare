import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { PlanTier } from '@/types';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean);
const VALID_TIERS: PlanTier[] = ['free', 'basic', 'pro', 'enterprise'];

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    // Server-side admin check
    if (!ADMIN_EMAILS.includes(user.email || '')) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const { tier } = await request.json();

    if (!tier || !VALID_TIERS.includes(tier)) {
      return NextResponse.json({ error: '无效的套餐等级' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('profiles')
      .update({ plan_tier: tier })
      .eq('id', user.id);

    if (error) {
      return NextResponse.json({ error: '切换失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, tier });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
