import { NextRequest, NextResponse } from 'next/server';
import { verifyAlipayCallback } from '@/lib/alipay';
import { createAdminClient } from '@/lib/supabase/admin';
import { activateOrder } from '@/lib/payment-utils';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const params: Record<string, string> = {};
    formData.forEach((value, key) => { params[key] = value.toString(); });

    // 验证签名
    if (!verifyAlipayCallback(params)) {
      console.error('Alipay webhook: invalid signature');
      return new NextResponse('fail', { status: 400 });
    }

    // 只处理支付成功
    if (params.trade_status !== 'TRADE_SUCCESS') {
      return new NextResponse('success');
    }

    const outTradeNo = params.out_trade_no;
    const supabase = createAdminClient();

    const { data: order } = await supabase
      .from('orders')
      .select('*')
      .eq('out_trade_no', outTradeNo)
      .single();

    if (!order || order.status === 'paid') {
      return new NextResponse('success');
    }

    await activateOrder(supabase, order);

    return new NextResponse('success');
  } catch (err) {
    console.error('Alipay webhook error:', err);
    return new NextResponse('fail', { status: 500 });
  }
}
