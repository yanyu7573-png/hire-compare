import { NextRequest, NextResponse } from 'next/server';
import { decryptWechatResource } from '@/lib/wechatpay';
import { createAdminClient } from '@/lib/supabase/admin';
import { activateOrder } from '@/lib/payment-utils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const data = JSON.parse(body);

    // 解密 resource
    const { ciphertext, nonce, associated_data } = data.resource;
    const plaintext = decryptWechatResource(ciphertext, nonce, associated_data);
    const trade = JSON.parse(plaintext);

    // 只处理支付成功
    if (trade.trade_state !== 'SUCCESS') {
      return NextResponse.json({ code: 'SUCCESS', message: '非支付成功通知' });
    }

    const outTradeNo = trade.out_trade_no as string;
    const supabase = createAdminClient();

    const { data: order } = await supabase
      .from('orders')
      .select('*')
      .eq('out_trade_no', outTradeNo)
      .single();

    if (!order || order.status === 'paid') {
      return NextResponse.json({ code: 'SUCCESS', message: 'OK' });
    }

    await activateOrder(supabase, order);

    return NextResponse.json({ code: 'SUCCESS', message: 'OK' });
  } catch (err) {
    console.error('WeChat Pay webhook error:', err);
    // 微信要求失败时返回非 SUCCESS，会重试
    return NextResponse.json({ code: 'FAIL', message: 'server error' }, { status: 500 });
  }
}
