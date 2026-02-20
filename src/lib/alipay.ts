/**
 * 支付宝当面付（扫码付）客户端
 * 文档：https://opendocs.alipay.com/open/194/106078
 */
import { AlipaySdk } from 'alipay-sdk';

let _client: AlipaySdk | null = null;

function getClient(): AlipaySdk {
  if (!_client) {
    _client = new AlipaySdk({
      appId: process.env.ALIPAY_APP_ID!,
      privateKey: (process.env.ALIPAY_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      alipayPublicKey: (process.env.ALIPAY_PUBLIC_KEY || '').replace(/\\n/g, '\n'),
      gateway: 'https://openapi.alipay.com/gateway.do',
      signType: 'RSA2',
    });
  }
  return _client;
}

export interface AlipayPrecreateResult {
  qrCode: string;  // 用于生成二维码的 URL
}

/**
 * 创建支付宝当面付预创建订单（扫码付）
 */
export async function createAlipayPrecreateOrder(params: {
  subject: string;
  outTradeNo: string;
  totalAmount: string;  // 元，字符串，如 "29.00"
  notifyUrl: string;
}): Promise<AlipayPrecreateResult> {
  const client = getClient();

  const result = await client.exec('alipay.trade.precreate', {
    notify_url: params.notifyUrl,
    bizContent: {
      out_trade_no: params.outTradeNo,
      total_amount: params.totalAmount,
      subject: params.subject,
    },
  });

  if (result.code !== '10000') {
    throw new Error(result.subMsg || result.msg || '支付宝下单失败');
  }

  return { qrCode: result.qrCode };
}

/**
 * 查询支付宝订单状态
 */
export async function queryAlipayOrder(outTradeNo: string): Promise<{
  tradeStatus: string;  // WAIT_BUYER_PAY / TRADE_SUCCESS / TRADE_CLOSED 等
  tradeNo?: string;
}> {
  const client = getClient();

  const result = await client.exec('alipay.trade.query', {
    bizContent: { out_trade_no: outTradeNo },
  });

  if (result.code !== '10000') {
    throw new Error(result.subMsg || result.msg || '查询失败');
  }

  return {
    tradeStatus: result.tradeStatus || 'UNKNOWN',
    tradeNo: result.tradeNo,
  };
}

/**
 * 验证支付宝异步通知签名
 * 传入 req.body（URLSearchParams 解析后的对象）
 */
export function verifyAlipayCallback(params: Record<string, string>): boolean {
  try {
    const client = getClient();
    return client.checkNotifySign(params);
  } catch {
    return false;
  }
}
