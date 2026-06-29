import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { orderId } = (await request.json()) as { orderId: string };
    if (!orderId) {
      return NextResponse.json({ error: '缺少订单号' }, { status: 400 });
    }

    const orders = await db.order.findMany({
      where: {
        user_id: session.user.id,
        out_trade_no: { in: [`${orderId}W`, `${orderId}A`] },
      },
      select: { status: true, plan_tier: true },
    });

    if (!orders || orders.length === 0) {
      return NextResponse.json({ error: '订单不存在' }, { status: 404 });
    }

    const paidOrder = orders.find((o) => o.status === 'paid');
    if (paidOrder) {
      return NextResponse.json({ status: 'paid', tier: paidOrder.plan_tier });
    }

    return NextResponse.json({ status: 'pending', tier: orders[0].plan_tier });
  } catch (err: any) {
    console.error('Payment status error:', err);
    return NextResponse.json({ error: err.message || '查询失败' }, { status: 500 });
  }
}
