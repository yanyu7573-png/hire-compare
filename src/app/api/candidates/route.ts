import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json({ error: '缺少 projectId' }, { status: 400 });
    }

    // Verify project ownership
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { user_id: true },
    });

    if (!project || project.user_id !== session.user.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const candidates = await db.candidate.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: 'asc' },
    });

    return NextResponse.json({ candidates });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const body = await request.json();
    const { project_id, file_name, file_url, file_type, status } = body;

    if (!project_id) {
      return NextResponse.json({ error: '缺少 project_id' }, { status: 400 });
    }

    const project = await db.project.findUnique({
      where: { id: project_id },
      select: { user_id: true },
    });

    if (!project || project.user_id !== session.user.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const candidate = await db.candidate.create({
      data: { project_id, file_name, file_url, file_type, status: status ?? 'parsing' },
    });

    return NextResponse.json({ candidate });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
