import { NextRequest, NextResponse } from 'next/server';

// Direct WeChat Pay webhook is no longer used — payments go through PayJS.
// PayJS webhook is at /api/webhooks/payjs
export async function POST(_request: NextRequest) {
  return NextResponse.json({ code: 'SUCCESS', message: 'OK' });
}
