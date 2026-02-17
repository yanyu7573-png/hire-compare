import crypto from 'crypto';

const PAYJS_API_BASE = 'https://payjs.cn/api';

/**
 * Generate MD5 sign for Payjs API.
 * Steps: sort params by key, join as key=value&, append &key=SECRET, MD5 uppercase.
 */
export function createSign(
  params: Record<string, string | number>,
  key: string
): string {
  const sorted = Object.keys(params)
    .filter((k) => k !== 'sign' && params[k] !== '' && params[k] !== undefined)
    .sort();

  const str = sorted.map((k) => `${k}=${params[k]}`).join('&') + `&key=${key}`;
  return crypto.createHash('md5').update(str).digest('hex').toUpperCase();
}

/**
 * Verify callback sign from Payjs.
 */
export function verifySign(
  params: Record<string, string | number>,
  key: string
): boolean {
  const expected = createSign(params, key);
  return expected === params.sign;
}

interface CreateNativeOrderParams {
  body: string;
  outTradeNo: string;
  totalFee: number; // in cents (分)
  type?: 'wechat' | 'alipay';
  notifyUrl: string;
}

interface NativeOrderResult {
  qrcode: string;
  payjs_order_id: string;
}

/**
 * Create a native (QR code) payment order via Payjs.
 * type: 'wechat' uses /api/native, 'alipay' uses /api/native with type param.
 */
export async function createNativeOrder(
  params: CreateNativeOrderParams
): Promise<NativeOrderResult> {
  const mchid = process.env.PAYJS_MCHID!;
  const key = process.env.PAYJS_KEY!;

  const requestParams: Record<string, string | number> = {
    mchid,
    total_fee: params.totalFee,
    out_trade_no: params.outTradeNo,
    body: params.body,
    notify_url: params.notifyUrl,
  };

  if (params.type === 'alipay') {
    requestParams.type = 'alipay';
  }

  requestParams.sign = createSign(requestParams, key);

  const response = await fetch(`${PAYJS_API_BASE}/native`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(
      Object.entries(requestParams).map(([k, v]) => [k, String(v)])
    ).toString(),
  });

  const data = await response.json();

  if (data.return_code !== 1) {
    throw new Error(data.return_msg || 'Payjs order creation failed');
  }

  return {
    qrcode: data.qrcode,
    payjs_order_id: data.payjs_order_id,
  };
}
