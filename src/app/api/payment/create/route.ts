import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createWechatNativeOrder } from '@/lib/wechatpay';
import { createAlipayPrecreateOrder } from '@/lib/alipay';
import { PLAN_LIMITS, QUOTA_PACKS } from '@/lib/constants';
import type { PlanTier } from '@/types';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const payload = await request.json();
    const orderType = payload.type as 'plan' | 'quota';

    let totalFen: number;       // 微信支付单位：分
    let totalYuan: string;      // 支付宝单位：元（字符串）
    let subject: string;
    let orderData: {
      order_type: string;
      plan_tier: string | null;
      months: number;
      quota_amount: number | null;
    };

    if (orderType === 'quota') {
      const quotaAmount = payload.quotaAmount as number;
      const pack = QUOTA_PACKS.find((p) => p.amount === quotaAmount);
      if (!pack) {
        return NextResponse.json({ error: '无效的额度包' }, { status: 400 });
      }
      totalFen = pack.price * 100;
      totalYuan = pack.price.toFixed(2);
      subject = `HireCompare 额度包 - ${pack.amount}个额度`;
      orderData = { order_type: 'quota', plan_tier: null, months: 0, quota_amount: pack.amount };
    } else {
      const tier = payload.tier as PlanTier;
      const months = payload.months ?? 1;

      if (!tier || tier === 'free' || !PLAN_LIMITS[tier]) {
        return NextResponse.json({ error: '无效的套餐类型' }, { status: 400 });
      }
      if (months < 1 || months > 12 || !Number.isInteger(months)) {
        return NextResponse.json({ error: '购买月数无效' }, { status: 400 });
      }

      const priceYuan = PLAN_LIMITS[tier].price_monthly * months;
      totalFen = priceYuan * 100;
      totalYuan = priceYuan.toFixed(2);
      subject = `HireCompare ${PLAN_LIMITS[tier].label} - ${months}个月`;
      orderData = { order_type: 'plan', plan_tier: tier, months, quota_amount: null };
    }

    const baseOrderNo = `HC${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const wechatOrderNo = `${baseOrderNo}W`;
    const alipayOrderNo = `${baseOrderNo}A`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL!;

    // 并行创建微信 + 支付宝订单
    const [wechatResult, alipayResult] = await Promise.all([
      createWechatNativeOrder({
        description: subject,
        outTradeNo: wechatOrderNo,
        totalFee: totalFen,
        notifyUrl: `${appUrl}/api/webhooks/wechatpay`,
      }),
      createAlipayPrecreateOrder({
        subject,
        outTradeNo: alipayOrderNo,
        totalAmount: totalYuan,
        notifyUrl: `${appUrl}/api/webhooks/alipay`,
      }),
    ]);

    // 写入数据库
    const admin = createAdminClient();
    const base = { user_id: user.id, ...orderData, total_fee: totalFen, status: 'pending' };

    const { error: insertError } = await admin.from('orders').insert([
      { ...base, out_trade_no: wechatOrderNo, pay_type: 'wechat' },
      { ...base, out_trade_no: alipayOrderNo, pay_type: 'alipay' },
    ]);

    if (insertError) {
      console.error('Insert orders error:', insertError);
      return NextResponse.json({ error: '创建订单失败' }, { status: 500 });
    }

    return NextResponse.json({
      orderId: baseOrderNo,
      wechat_qrcode: wechatResult.codeUrl,
      alipay_qrcode: alipayResult.qrCode,
    });
  } catch (err: any) {
    console.error('Payment create error:', err);
    return NextResponse.json({ error: err.message || '支付创建失败' }, { status: 500 });
  }
}
