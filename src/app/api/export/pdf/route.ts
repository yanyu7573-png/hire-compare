import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateComparisonPDF } from '@/lib/export/pdf';
import { DEFAULT_DIMENSIONS, PLAN_LIMITS } from '@/lib/constants';
import type { Candidate, DimensionWeights, PlanTier } from '@/types';
import { requireAuth } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  try {
    const { tier, error: authError } = await requireAuth();
    if (authError) return authError;

    if (!PLAN_LIMITS[tier].export) {
      return NextResponse.json({ error: '导出功能需要升级到专业版或以上套餐' }, { status: 403 });
    }

    const { projectId, weights } = await request.json();

    const admin = createAdminClient();
    const [{ data: project }, { data: candidates }] = await Promise.all([
      admin.from('projects').select('name, dimensions').eq('id', projectId).single(),
      admin.from('candidates').select('*').eq('project_id', projectId).eq('status', 'ready'),
    ]);

    if (!project || !candidates) {
      return NextResponse.json({ error: '数据不存在' }, { status: 404 });
    }

    const dimensions = project.dimensions || DEFAULT_DIMENSIONS;

    const pdfBuffer = generateComparisonPDF(
      project.name,
      candidates as Candidate[],
      weights as DimensionWeights,
      dimensions
    );

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="report.pdf"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
