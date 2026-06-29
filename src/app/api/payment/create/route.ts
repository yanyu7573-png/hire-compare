import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNativeOrder } from '@/lib/payjs';
import { PLAN_LIMITS, QUOTA_PACKS } from '@/lib/constants';
import type { PlanTier } from '@/types';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const payload = await request.json();
    const orderType = payload.type as 'plan' | 'quota';

    let totalFen: number;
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
      totalFen = PLAN_LIMITS[tier].price_monthly * months * 100;
      subject = `HireCompare ${PLAN_LIMITS[tier].label} - ${months}个月`;
      orderData = { order_type: 'plan', plan_tier: tier, months, quota_amount: null };
    }

    const outTradeNo = `HC${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
    const notifyUrl = `${appUrl}/api/webhooks/payjs`;

    // PayJS 同时返回微信和支付宝二维码
    const [wechatResult, alipayResult] = await Promise.all([
      createNativeOrder({ body: subject, outTradeNo: `${outTradeNo}W`, totalFee: totalFen, type: 'wechat', notifyUrl }),
      createNativeOrder({ body: subject, outTradeNo: `${outTradeNo}A`, totalFee: totalFen, type: 'alipay', notifyUrl }),
    ]);

    const base = {
      user_id: session.user.id,
      ...orderData,
      total_fee: totalFen,
      status: 'pending',
      pay_type: 'payjs',
    };

    await db.order.createMany({
      data: [
        { ...base, out_trade_no: `${outTradeNo}W`, payjs_order_id: wechatResult.payjs_order_id },
        { ...base, out_trade_no: `${outTradeNo}A`, payjs_order_id: alipayResult.payjs_order_id },
      ],
    });

    return NextResponse.json({
      orderId: outTradeNo,
      wechat_qrcode: wechatResult.qrcode,
      alipay_qrcode: alipayResult.qrcode,
    });
  } catch (err: any) {
    console.error('Payment create error:', err);
    return NextResponse.json({ error: err.message || '支付创建失败' }, { status: 500 });
  }
}
