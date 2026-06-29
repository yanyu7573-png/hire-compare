/**
 * In-memory store for SMS verification codes.
 * Single-instance only — use Redis for multi-instance deployments.
 */

interface CodeEntry {
  code: string;
  expiresAt: number;
  attempts: number; // failed verify attempts
}

const store = new Map<string, CodeEntry>();

const CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

// Clean up expired entries periodically
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store.entries()) {
      if (v.expiresAt < now) store.delete(k);
    }
  }, 60_000);
}

export function storeCode(phone: string, code: string): void {
  store.set(phone, { code, expiresAt: Date.now() + CODE_TTL_MS, attempts: 0 });
}

/** Returns true if code is valid and clears it. Returns false otherwise. */
export function verifyCode(phone: string, code: string): boolean {
  const entry = store.get(phone);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) { store.delete(phone); return false; }
  if (entry.attempts >= MAX_ATTEMPTS) { store.delete(phone); return false; }

  if (entry.code !== code) {
    entry.attempts++;
    return false;
  }

  store.delete(phone); // one-time use
  return true;
}

export function hasRecentCode(phone: string): boolean {
  const entry = store.get(phone);
  if (!entry) return false;
  // Block re-send if code was generated less than 60 seconds ago
  return entry.expiresAt > Date.now() + CODE_TTL_MS - 60_000;
}
