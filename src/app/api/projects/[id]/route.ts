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
    const project = await db.project.findUnique({ where: { id } });

    if (!project || project.user_id !== session.user.id) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    return NextResponse.json({ project });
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
    const existing = await db.project.findUnique({ where: { id } });

    if (!existing || existing.user_id !== session.user.id) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    const body = await request.json();
    const allowedFields = [
      'name',
      'description',
      'job_description',
      'jd_parsed',
      'dimensions',
      'dimension_weights',
      'jd_enhanced',
      'jd_industry_insights',
    ];
    const updateData: Record<string, any> = {};
    for (const key of allowedFields) {
      if (key in body) updateData[key] = body[key];
    }

    const project = await db.project.update({ where: { id }, data: updateData });
    return NextResponse.json({ project });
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
    const existing = await db.project.findUnique({ where: { id } });

    if (!existing || existing.user_id !== session.user.id) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    await db.project.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
