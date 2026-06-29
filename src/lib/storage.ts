/**
 * 文件存储层 — 统一走阿里云 OSS
 */

function getOssClient() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const OSS = require('ali-oss');
  return new OSS({
    region: process.env.OSS_REGION!,
    accessKeyId: process.env.OSS_ACCESS_KEY_ID!,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET!,
    bucket: process.env.OSS_BUCKET!,
  });
}

export async function uploadFile(
  filePath: string,
  buffer: Buffer,
  _contentType: string
): Promise<void> {
  const client = getOssClient();
  await client.put(filePath, buffer);
}

export async function downloadFile(filePath: string): Promise<Buffer | null> {
  try {
    const client = getOssClient();
    const result = await client.get(filePath);
    return result.content as Buffer;
  } catch {
    return null;
  }
}
