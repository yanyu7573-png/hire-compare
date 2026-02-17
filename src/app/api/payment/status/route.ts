import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { orderId } = (await request.json()) as { orderId: string };
    if (!orderId) {
      return NextResponse.json({ error: '缺少订单号' }, { status: 400 });
    }

    // Query both wechat and alipay orders for this orderId prefix
    const admin = createAdminClient();
    const { data: orders, error } = await admin
      .from('orders')
      .select('status, plan_tier')
      .eq('user_id', user.id)
      .or(`out_trade_no.eq.${orderId}W,out_trade_no.eq.${orderId}A`);

    if (error || !orders || orders.length === 0) {
      return NextResponse.json({ error: '订单不存在' }, { status: 404 });
    }

    // If any order is paid, return paid status
    const paidOrder = orders.find((o) => o.status === 'paid');
    if (paidOrder) {
      return NextResponse.json({
        status: 'paid',
        tier: paidOrder.plan_tier,
      });
    }

    return NextResponse.json({
      status: 'pending',
      tier: orders[0].plan_tier,
    });
  } catch (err: any) {
    console.error('Payment status error:', err);
    return NextResponse.json(
      { error: err.message || '查询失败' },
      { status: 500 }
    );
  }
}
