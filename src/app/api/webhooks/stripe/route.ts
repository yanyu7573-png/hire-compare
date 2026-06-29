import { NextRequest, NextResponse } from 'next/server';

// Stripe webhook is no longer used in the China deployment.
// Kept as a stub to avoid routing errors.
export async function POST(_request: NextRequest) {
  return NextResponse.json({ received: true });
}
