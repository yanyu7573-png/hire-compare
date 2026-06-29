import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyToken } from '@/lib/mailer';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token') || '';
  const email = searchParams.get('email') || '';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (!token || !email) {
    return NextResponse.redirect(`${appUrl}/login?error=invalid_link`);
  }

  if (!verifyToken(email, token, 24 * 60 * 60 * 1000)) {
    return NextResponse.redirect(`${appUrl}/login?error=expired_link`);
  }

  const user = await db.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email_verified: true },
  });

  if (!user) {
    return NextResponse.redirect(`${appUrl}/login?error=invalid_link`);
  }

  if (!user.email_verified) {
    await db.user.update({
      where: { email: email.toLowerCase() },
      data: { email_verified: true },
    });
  }

  return NextResponse.redirect(`${appUrl}/login?verified=1`);
}
