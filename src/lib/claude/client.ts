import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function getClaudeClient(): Anthropic {
  if (!client) {
    client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!,
      // 国内版：设置 ANTHROPIC_BASE_URL 指向服务器上的代理地址
      ...(process.env.ANTHROPIC_BASE_URL
        ? { baseURL: process.env.ANTHROPIC_BASE_URL }
        : {}),
    });
  }
  return client;
}

/**
 * Wrap a Claude API call with automatic retry + exponential backoff on 429.
 * maxRetries=3, initial delay 10s, doubles each time.
 */
export async function claudeWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
): Promise<T> {
  let delay = 10_000; // 10s initial
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      const is429 = err?.status === 429 || err?.error?.type === 'rate_limit_error';
      if (is429 && attempt < maxRetries) {
        // Honour Retry-After header if present
        const retryAfter = err?.headers?.['retry-after'];
        const waitMs = retryAfter ? Number(retryAfter) * 1000 : delay;
        await new Promise((r) => setTimeout(r, waitMs));
        delay *= 2;
        continue;
      }
      throw err;
    }
  }
  throw new Error('Max retries exceeded');
}
