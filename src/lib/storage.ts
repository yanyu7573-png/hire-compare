/**
 * 统一文件存储抽象层
 * STORAGE_PROVIDER=supabase → 用 Supabase Storage（国际版默认）
 * STORAGE_PROVIDER=oss      → 用阿里云 OSS（国内版）
 */

const PROVIDER = process.env.STORAGE_PROVIDER || 'supabase';

export async function uploadFile(
  filePath: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  if (PROVIDER === 'oss') {
    await ossUpload(filePath, buffer, contentType);
  } else {
    await supabaseUpload(filePath, buffer, contentType);
  }
}

export async function downloadFile(filePath: string): Promise<Buffer | null> {
  if (PROVIDER === 'oss') {
    return ossDownload(filePath);
  } else {
    return supabaseDownload(filePath);
  }
}

// ─── Supabase Storage ──────────────────────────────────────────────────────

async function supabaseUpload(
  filePath: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const supabase = createAdminClient();
  const { error } = await supabase.storage
    .from('resumes')
    .upload(filePath, buffer, { contentType, upsert: true });
  if (error) throw error;
}

async function supabaseDownload(filePath: string): Promise<Buffer | null> {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const supabase = createAdminClient();
  const { data, error } = await supabase.storage.from('resumes').download(filePath);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

// ─── 阿里云 OSS ────────────────────────────────────────────────────────────

function getOssClient() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const OSS = require('ali-oss');
  return new OSS({
    region: process.env.OSS_REGION!,           // 如 oss-cn-hangzhou
    accessKeyId: process.env.OSS_ACCESS_KEY_ID!,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET!,
    bucket: process.env.OSS_BUCKET!,
  });
}

async function ossUpload(
  filePath: string,
  buffer: Buffer,
  _contentType: string,
): Promise<void> {
  const client = getOssClient();
  await client.put(filePath, buffer);
}

async function ossDownload(filePath: string): Promise<Buffer | null> {
  try {
    const client = getOssClient();
    const result = await client.get(filePath);
    return result.content as Buffer;
  } catch {
    return null;
  }
}
