/**
 * 微信支付 v3 API 客户端
 * 文档：https://pay.weixin.qq.com/wiki/doc/apiv3/open/pay/chapter2_7_0.shtml
 */
import crypto from 'crypto';

const WECHAT_API_BASE = 'https://api.mch.weixin.qq.com';

function getMchId() { return process.env.WECHAT_PAY_MCHID!; }
function getSerialNo() { return process.env.WECHAT_PAY_SERIAL_NO!; }
function getPrivateKey() {
  // 换行符在环境变量里可能被转义，需还原
  return (process.env.WECHAT_PAY_PRIVATE_KEY || '').replace(/\\n/g, '\n');
}
function getApiV3Key() { return process.env.WECHAT_PAY_API_V3_KEY!; }

/**
 * 生成请求签名（SHA256withRSA）
 */
function buildSignature(message: string): string {
  return crypto
    .createSign('RSA-SHA256')
    .update(message)
    .sign(getPrivateKey(), 'base64');
}

/**
 * 生成 Authorization 请求头
 */
function buildAuthorization(method: string, url: string, body: string): string {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const urlObj = new URL(url);
  const canonicalUrl = urlObj.pathname + (urlObj.search || '');

  const message = `${method}\n${canonicalUrl}\n${timestamp}\n${nonce}\n${body}\n`;
  const signature = buildSignature(message);

  return (
    `WECHATPAY2-SHA256-RSA2048 ` +
    `mchid="${getMchId()}",` +
    `nonce_str="${nonce}",` +
    `timestamp="${timestamp}",` +
    `serial_no="${getSerialNo()}",` +
    `signature="${signature}"`
  );
}

/**
 * 验证微信回调签名
 * headers: wechatpay-timestamp, wechatpay-nonce, wechatpay-signature, wechatpay-serial
 */
export function verifyWechatCallback(
  timestamp: string,
  nonce: string,
  body: string,
  signature: string,
  platformPublicKey: string,
): boolean {
  const message = `${timestamp}\n${nonce}\n${body}\n`;
  try {
    return crypto
      .createVerify('RSA-SHA256')
      .update(message)
      .verify(platformPublicKey, signature, 'base64');
  } catch {
    return false;
  }
}

/**
 * 解密微信回调通知中的 resource 字段（AES-256-GCM）
 */
export function decryptWechatResource(
  ciphertext: string,
  nonce: string,
  associatedData: string,
): string {
  const key = Buffer.from(getApiV3Key(), 'utf8');
  const iv = Buffer.from(nonce, 'utf8');
  const ciphertextBuf = Buffer.from(ciphertext, 'base64');
  const authTag = ciphertextBuf.slice(ciphertextBuf.length - 16);
  const data = ciphertextBuf.slice(0, ciphertextBuf.length - 16);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  decipher.setAAD(Buffer.from(associatedData, 'utf8'));

  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export interface WechatNativeOrderResult {
  codeUrl: string;        // 用于生成二维码的 URL
  prepayId?: string;
}

/**
 * 创建微信 Native 支付订单（扫码付）
 * 返回 code_url，前端用它生成二维码
 */
export async function createWechatNativeOrder(params: {
  description: string;
  outTradeNo: string;
  totalFee: number;  // 分
  notifyUrl: string;
}): Promise<WechatNativeOrderResult> {
  const url = `${WECHAT_API_BASE}/v3/pay/transactions/native`;
  const appid = process.env.WECHAT_PAY_APPID!;

  const body = JSON.stringify({
    appid,
    mchid: getMchId(),
    description: params.description,
    out_trade_no: params.outTradeNo,
    notify_url: params.notifyUrl,
    amount: { total: params.totalFee, currency: 'CNY' },
  });

  const authorization = buildAuthorization('POST', url, body);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authorization,
    },
    body,
  });

  const data = await res.json();
  if (!res.ok || !data.code_url) {
    throw new Error(data.message || data.code || '微信支付下单失败');
  }

  return { codeUrl: data.code_url };
}

/**
 * 查询微信订单状态
 */
export async function queryWechatOrder(outTradeNo: string): Promise<{
  tradeState: string;  // SUCCESS / NOTPAY / CLOSED 等
  transactionId?: string;
}> {
  const url = `${WECHAT_API_BASE}/v3/pay/transactions/out-trade-no/${outTradeNo}?mchid=${getMchId()}`;
  const authorization = buildAuthorization('GET', url, '');

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: authorization,
    },
  });

  const data = await res.json();
  return {
    tradeState: data.trade_state || 'UNKNOWN',
    transactionId: data.transaction_id,
  };
}
