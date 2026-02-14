import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateComparisonExcel } from '@/lib/export/excel';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import type { Candidate, DimensionWeights } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const { projectId, weights } = await request.json();

    const supabase = createAdminClient();
    const [{ data: project }, { data: candidates }] = await Promise.all([
      supabase.from('projects').select('name, dimensions').eq('id', projectId).single(),
      supabase.from('candidates').select('*').eq('project_id', projectId).eq('status', 'ready'),
    ]);

    if (!project || !candidates) {
      return NextResponse.json({ error: '数据不存在' }, { status: 404 });
    }

    const dimensions = project.dimensions || DEFAULT_DIMENSIONS;

    const excelBuffer = generateComparisonExcel(
      project.name,
      candidates as Candidate[],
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
