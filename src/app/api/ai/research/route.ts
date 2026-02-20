import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClaudeClient } from '@/lib/claude/client';
import { RESEARCH_PROMPT } from '@/lib/claude/prompts';
import { requireAuth, requirePlanFeature } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { user, tier, error: authError } = await requireAuth();
    if (authError) return authError;
    const planError = requirePlanFeature(tier, 'web_research');
    if (planError) return planError;
    const { candidateId } = await request.json();

    if (!candidateId) {
      return NextResponse.json({ error: '缺少candidateId' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: candidate } = await supabase
      .from('candidates')
      .select('*, projects!inner(user_id)')
      .eq('id', candidateId)
      .single();

    if (!candidate) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    if ((candidate as any).projects.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const parsed = candidate.parsed_data as any;
    const name = parsed?.name || '';
    const company = parsed?.experience?.[0]?.company || '';
    const title = parsed?.experience?.[0]?.title || '';

    // Use Claude to generate a research summary based on candidate info
    const claude = getClaudeClient();
    const searchContext = `候选人: ${name}, 当前/最近职位: ${title} @ ${company}, 技能: ${(parsed?.skills || []).slice(0, 5).join(', ')}`;

    const message = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 2048,
      messages: [
        {
          role: 'user',
          content: `${RESEARCH_PROMPT}\n\n基于候选人信息进行分析（注意：这是基于简历信息的推测性分析，非实际搜索结果）：\n${searchContext}`,
        },
      ],
    });

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    const researchData = extractAndParseJSON(responseText);
    if (!researchData) {
      throw new Error('调研结果解析失败');
    }

    const research = {
      ...researchData,
      researched_at: new Date().toISOString(),
    };

    await supabase
      .from('candidates')
      .update({ research_data: research })
      .eq('id', candidateId);

    return NextResponse.json({ research });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
