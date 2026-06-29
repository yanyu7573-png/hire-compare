import { NextRequest, NextResponse } from 'next/server';

// Direct Alipay webhook is no longer used — payments go through PayJS.
// PayJS webhook is at /api/webhooks/payjs
export async function POST(_request: NextRequest) {
  return new NextResponse('success');
}
