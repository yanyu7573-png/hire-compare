import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { id } = await params;
    const candidate = await db.candidate.findUnique({
      where: { id },
      include: { project: { select: { user_id: true } } },
    });

    if (!candidate || candidate.project.user_id !== session.user.id) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    return NextResponse.json({ candidate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.candidate.findUnique({
      where: { id },
      include: { project: { select: { user_id: true } } },
    });

    if (!existing || existing.project.user_id !== session.user.id) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    const body = await request.json();
    const candidate = await db.candidate.update({ where: { id }, data: body });
    return NextResponse.json({ candidate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.candidate.findUnique({
      where: { id },
      include: { project: { select: { user_id: true } } },
    });

    if (!existing || existing.project.user_id !== session.user.id) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    await db.candidate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
