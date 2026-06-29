import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { password } = await request.json();

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, password: true, phone: true, phone_verified: true },
    });

    if (!user) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // Phone-only users don't have a password — skip verification
    if (user.password) {
      if (!password) {
        return NextResponse.json({ error: '请输入密码以确认注销' }, { status: 400 });
      }
      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return NextResponse.json({ error: '密码不正确' }, { status: 400 });
      }
    }

    // Cascade delete handled by Prisma (projects → candidates, orders)
    await db.user.delete({ where: { id: session.user.id } });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete account error:', error);
    return NextResponse.json({ error: error.message || '注销失败' }, { status: 500 });
  }
}
