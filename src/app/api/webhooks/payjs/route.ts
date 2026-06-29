import { NextRequest, NextResponse } from 'next/server';
import { verifySign } from '@/lib/payjs';
import { db } from '@/lib/db';
import { activateOrder } from '@/lib/payment-utils';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const params: Record<string, string | number> = {};
    formData.forEach((value, key) => {
      params[key] = value.toString();
    });

    const key = process.env.PAYJS_KEY!;
    if (!verifySign(params, key)) {
      console.error('Payjs webhook: invalid signature');
      return new NextResponse('fail', { status: 400 });
    }

    const returnCode = Number(params.return_code);
    if (returnCode !== 1) {
      return new NextResponse('success');
    }

    const outTradeNo = params.out_trade_no as string;
    const payjsOrderId = params.payjs_order_id as string;

    const order = await db.order.findUnique({
      where: { out_trade_no: outTradeNo },
    });

    if (!order) {
      console.error('Payjs webhook: order not found', outTradeNo);
      return new NextResponse('fail', { status: 404 });
    }

    if (order.status === 'paid') {
      return new NextResponse('success');
    }

    // Update payjs_order_id before activating
    await db.order.update({
      where: { id: order.id },
      data: { payjs_order_id: payjsOrderId },
    });

    await activateOrder(order);

    return new NextResponse('success');
  } catch (err) {
    console.error('Payjs webhook error:', err);
    return new NextResponse('fail', { status: 500 });
  }
}
