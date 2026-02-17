import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createNativeOrder } from '@/lib/payjs';
import { PLAN_LIMITS, QUOTA_PACKS } from '@/lib/constants';
import type { PlanTier } from '@/types';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const payload = await request.json();
    const orderType = payload.type as 'plan' | 'quota';

    let totalFee: number;
    let body: string;
    let orderData: {
      order_type: string;
      plan_tier: string | null;
      months: number;
      quota_amount: number | null;
    };

    if (orderType === 'quota') {
      // Quota pack purchase
      const quotaAmount = payload.quotaAmount as number;
      const pack = QUOTA_PACKS.find((p) => p.amount === quotaAmount);
      if (!pack) {
        return NextResponse.json({ error: '无效的额度包' }, { status: 400 });
      }
      totalFee = pack.price * 100; // yuan to cents
      body = `额度包 - ${pack.amount}个额度`;
      orderData = {
        order_type: 'quota',
        plan_tier: null,
        months: 0,
        quota_amount: pack.amount,
      };
    } else {
      // Plan subscription purchase
      const tier = payload.tier as PlanTier;
      const months = payload.months ?? 1;

      if (!tier || tier === 'free' || !PLAN_LIMITS[tier]) {
        return NextResponse.json({ error: '无效的套餐类型' }, { status: 400 });
      }
      if (months < 1 || months > 12 || !Number.isInteger(months)) {
        return NextResponse.json({ error: '购买月数无效' }, { status: 400 });
      }

      const priceYuan = PLAN_LIMITS[tier].price_monthly;
      totalFee = priceYuan * 100 * months;
      body = `${PLAN_LIMITS[tier].label} - ${months}个月`;
      orderData = {
        order_type: 'plan',
        plan_tier: tier,
        months,
        quota_amount: null,
      };
    }

    // Generate unique order ID
    const outTradeNo = `PAY${Date.now()}${crypto.randomBytes(4).toString('hex')}`;
    const notifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/payjs`;

    // Create WeChat and Alipay orders in parallel
    const [wechatResult, alipayResult] = await Promise.all([
      createNativeOrder({
        body,
        outTradeNo: `${outTradeNo}W`,
        totalFee,
        type: 'wechat',
        notifyUrl,
      }),
      createNativeOrder({
        body,
        outTradeNo: `${outTradeNo}A`,
        totalFee,
        type: 'alipay',
        notifyUrl,
      }),
    ]);

    // Store both orders in database
    const admin = createAdminClient();
    const base = {
      user_id: user.id,
      ...orderData,
      total_fee: totalFee,
      status: 'pending',
    };

    const { error: insertError } = await admin
      .from('orders')
      .insert([
        {
          ...base,
          out_trade_no: `${outTradeNo}W`,
          payjs_order_id: wechatResult.payjs_order_id,
          pay_type: 'wechat',
        },
        {
          ...base,
          out_trade_no: `${outTradeNo}A`,
          payjs_order_id: alipayResult.payjs_order_id,
          pay_type: 'alipay',
        },
      ]);

    if (insertError) {
      console.error('Failed to insert orders:', insertError);
      return NextResponse.json({ error: '创建订单失败' }, { status: 500 });
    }

    return NextResponse.json({
      orderId: outTradeNo,
      wechat_qrcode: wechatResult.qrcode,
      alipay_qrcode: alipayResult.qrcode,
    });
  } catch (err: any) {
    console.error('Payment create error:', err);
    return NextResponse.json(
      { error: err.message || '支付创建失败' },
      { status: 500 }
    );
  }
}
