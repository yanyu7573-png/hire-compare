import { NextRequest, NextResponse } from 'next/server';
import { verifySign } from '@/lib/payjs';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const params: Record<string, string | number> = {};
    formData.forEach((value, key) => {
      params[key] = value.toString();
    });

    // Verify signature
    const key = process.env.PAYJS_KEY!;
    if (!verifySign(params, key)) {
      console.error('Payjs webhook: invalid signature');
      return new NextResponse('fail', { status: 400 });
    }

    // Check payment success
    const returnCode = Number(params.return_code);
    if (returnCode !== 1) {
      console.log('Payjs webhook: payment not successful', params);
      return new NextResponse('success');
    }

    const outTradeNo = params.out_trade_no as string;
    const payjsOrderId = params.payjs_order_id as string;

    const supabase = createAdminClient();

    // Find the order
    const { data: order, error: findError } = await supabase
      .from('orders')
      .select('*')
      .eq('out_trade_no', outTradeNo)
      .single();

    if (findError || !order) {
      console.error('Payjs webhook: order not found', outTradeNo);
      return new NextResponse('fail', { status: 404 });
    }

    // Skip if already paid
    if (order.status === 'paid') {
      return new NextResponse('success');
    }

    const now = new Date();

    // Update order status
    await supabase
      .from('orders')
      .update({
        status: 'paid',
        payjs_order_id: payjsOrderId,
        paid_at: now.toISOString(),
      })
      .eq('id', order.id);

    // Cancel the sibling order (the other payment method for the same purchase)
    const baseOrderNo = outTradeNo.slice(0, -1);
    const siblingPostfix = outTradeNo.endsWith('W') ? 'A' : 'W';
    await supabase
      .from('orders')
      .update({ status: 'expired' })
      .eq('out_trade_no', `${baseOrderNo}${siblingPostfix}`)
      .eq('status', 'pending');

    if (order.order_type === 'quota') {
      // Quota pack purchase: add to bonus_quota
      const { data: profile } = await supabase
        .from('profiles')
        .select('bonus_quota')
        .eq('id', order.user_id)
        .single();

      const currentBonus = profile?.bonus_quota ?? 0;
      await supabase
        .from('profiles')
        .update({ bonus_quota: currentBonus + (order.quota_amount || 0) })
        .eq('id', order.user_id);
    } else {
      // Plan subscription purchase: update tier and expiration
      const { data: profile } = await supabase
        .from('profiles')
        .select('plan_tier, plan_expires_at')
        .eq('id', order.user_id)
        .single();

      // Calculate new expiration: extend from current expiry if still active
      let baseDate = now;
      if (profile?.plan_expires_at) {
        const existingExpiry = new Date(profile.plan_expires_at);
        if (existingExpiry > now) {
          baseDate = existingExpiry;
        }
      }

      const newExpiry = new Date(baseDate);
      newExpiry.setMonth(newExpiry.getMonth() + order.months);

      // Reset weekly quota when upgrading; next reset is 7 days from now
      const nextResetAt = new Date(now);
      nextResetAt.setDate(nextResetAt.getDate() + 7);
      await supabase
        .from('profiles')
        .update({
          plan_tier: order.plan_tier,
          plan_expires_at: newExpiry.toISOString(),
          quota_used: 0,
          quota_reset_at: nextResetAt.toISOString(),
        })
        .eq('id', order.user_id);
    }

    return new NextResponse('success');
  } catch (err) {
    console.error('Payjs webhook error:', err);
    return new NextResponse('fail', { status: 500 });
  }
}
