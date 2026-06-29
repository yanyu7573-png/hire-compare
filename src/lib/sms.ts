/**
 * 阿里云短信服务客户端
 * 文档：https://help.aliyun.com/document_detail/101414.html
 */
import crypto from 'crypto';

const API_ENDPOINT = 'https://dysmsapi.aliyuncs.com';
const API_VERSION = '2017-05-25';

function percentEncode(s: string): string {
  return encodeURIComponent(s)
    .replace(/\+/g, '%20')
    .replace(/\*/g, '%2A')
    .replace(/%7E/g, '~');
}

function sign(params: Record<string, string>, secret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`)
    .join('&');
  const stringToSign = `GET&%2F&${percentEncode(sorted)}`;
  return crypto.createHmac('sha1', `${secret}&`).update(stringToSign).digest('base64');
}

export async function sendSmsCode(phone: string, code: string): Promise<void> {
  const accessKeyId = process.env.ALIYUN_SMS_ACCESS_KEY_ID!;
  const accessKeySecret = process.env.ALIYUN_SMS_ACCESS_KEY_SECRET!;
  const signName = process.env.ALIYUN_SMS_SIGN_NAME!;
  const templateCode = process.env.ALIYUN_SMS_TEMPLATE_CODE!;

  const params: Record<string, string> = {
    AccessKeyId: accessKeyId,
    Action: 'SendSms',
    Format: 'JSON',
    PhoneNumbers: phone,
    RegionId: 'cn-hangzhou',
    SignName: signName,
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: crypto.randomBytes(16).toString('hex'),
    SignatureVersion: '1.0',
    TemplateCode: templateCode,
    TemplateParam: JSON.stringify({ code }),
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    Version: API_VERSION,
  };

  params.Signature = sign(params, accessKeySecret);

  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_ENDPOINT}?${query}`);
  const data = await res.json() as { Code: string; Message: string };

  if (data.Code !== 'OK') {
    throw new Error(`短信发送失败：${data.Message} (${data.Code})`);
  }
}
