import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateComparisonExcel } from '@/lib/export/excel';
import { DEFAULT_DIMENSIONS, PLAN_LIMITS } from '@/lib/constants';
import type { Candidate, DimensionWeights, PlanTier } from '@/types';

export async function POST(request: NextRequest) {
  try {
    // Auth + plan check
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_tier, plan_expires_at')
      .eq('id', user.id)
      .single();

    const rawTier = (profile?.plan_tier || 'free') as PlanTier;
    const isExpired = rawTier !== 'free' && profile?.plan_expires_at
      ? new Date(profile.plan_expires_at) < new Date()
      : false;
    const tier = isExpired ? 'free' as PlanTier : rawTier;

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
