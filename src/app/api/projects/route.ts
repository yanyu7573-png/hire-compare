import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const projects = await db.project.findMany({
      where: { user_id: session.user.id },
      orderBy: { created_at: 'desc' },
      include: { _count: { select: { candidates: true } } },
    });

    return NextResponse.json({ projects });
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
    const {
      name,
      description,
      job_description,
      jd_parsed,
      dimensions,
      dimension_weights,
      jd_enhanced,
      jd_industry_insights,
    } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: '项目名称不能为空' }, { status: 400 });
    }

    const project = await db.project.create({
      data: {
        user_id: session.user.id,
        name: name.trim(),
        description: description?.trim() || null,
        job_description: job_description?.trim() || null,
        jd_industry_insights: jd_industry_insights ?? null,
        // 以下字段前端未传时，交给 schema 默认值处理
        ...(jd_parsed !== undefined ? { jd_parsed } : {}),
        ...(dimensions !== undefined ? { dimensions } : {}),
        ...(dimension_weights !== undefined ? { dimension_weights } : {}),
        ...(jd_enhanced !== undefined ? { jd_enhanced } : {}),
      },
    });

    return NextResponse.json({ project });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
