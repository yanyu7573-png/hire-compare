import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-auth';
import { db } from '@/lib/db';
import { generateComparisonExcel } from '@/lib/export/excel';
import { DEFAULT_DIMENSIONS, PLAN_LIMITS } from '@/lib/constants';
import type { Candidate, DimensionWeights } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const { user, tier, error: authError } = await requireAuth();
    if (authError) return authError;

    if (!PLAN_LIMITS[tier].export) {
      return NextResponse.json({ error: '导出功能需要升级到专业版或以上套餐' }, { status: 403 });
    }

    const { projectId, weights } = await request.json();

    const [project, candidates] = await Promise.all([
      db.project.findUnique({
        where: { id: projectId },
        select: { name: true, dimensions: true, user_id: true },
      }),
      db.candidate.findMany({
        where: { project_id: projectId, status: 'ready' },
      }),
    ]);

    if (!project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }
    if (project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const dimensions = (project.dimensions as any) || DEFAULT_DIMENSIONS;

    const excelBuffer = generateComparisonExcel(
      project.name,
      candidates as unknown as Candidate[],
      weights as DimensionWeights,
      dimensions
    );

    return new NextResponse(new Uint8Array(excelBuffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="report.xlsx"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
