import { NextRequest, NextResponse } from 'next/server';
import dns from 'dns/promises';

// Known disposable / temporary email domains
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.info', 'guerrillamail.biz',
  'guerrillamail.de', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com',
  'grr.la', 'sharklasers.com', 'spam4.me', 'trashmail.com', 'trashmail.me',
  'trashmail.net', 'tempmail.com', 'tempinbox.com', 'temp-mail.org', 'throwaway.email',
  'fakeinbox.com', 'yopmail.com', 'yopmail.fr', 'dispostable.com', 'mailnull.com',
  'spamgourmet.com', 'tempr.email', 'throwam.com', 'discardmail.com',
  'spamspot.com', 'maildrop.cc', 'mailnesia.com', 'spamfree24.org',
  'getairmail.com', 'filzmail.com', 'pookmail.com', 'safetymail.info',
  'tempsky.com', 'mintemail.com', 'binkmail.com', 'bobmail.info',
  'dayrep.com', 'courriel.fr.nf', 'moncourrier.fr.nf',
]);

const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ valid: false, reason: 'invalid_format' });
    }

    const trimmed = email.trim().toLowerCase();

    // 1. Format check
    if (!EMAIL_REGEX.test(trimmed)) {
      return NextResponse.json({ valid: false, reason: 'invalid_format' });
    }

    const domain = trimmed.split('@')[1];

    // 2. Disposable email check
    if (DISPOSABLE_DOMAINS.has(domain)) {
      return NextResponse.json({ valid: false, reason: 'disposable' });
    }

    // 3. MX record check — verifies the domain can receive email
    try {
      const records = await dns.resolveMx(domain);
      if (!records || records.length === 0) {
        return NextResponse.json({ valid: false, reason: 'no_mx' });
      }
    } catch {
      return NextResponse.json({ valid: false, reason: 'domain_not_found' });
    }

    return NextResponse.json({ valid: true });
  } catch {
    // On unexpected error, allow registration to proceed (fail-open)
    return NextResponse.json({ valid: true });
  }
}
