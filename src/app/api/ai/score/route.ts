import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClaudeClient, claudeWithRetry } from '@/lib/claude/client';
import { buildScorePrompt } from '@/lib/claude/prompts';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  let candidateId = '';
  try {
    const { error: authError } = await requireAuth();
    if (authError) return authError;

    const body = await request.json();
    candidateId = body.candidateId;
    const { projectId } = body;

    if (!candidateId || !projectId) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const supabase = createAdminClient();

    const [{ data: candidate }, { data: project }] = await Promise.all([
      supabase.from('candidates').select('*').eq('id', candidateId).single(),
      supabase.from('projects').select('*').eq('id', projectId).single(),
    ]);

    if (!candidate || !project) {
      return NextResponse.json({ error: '数据不存在' }, { status: 404 });
    }

    if (!project.job_description) {
      return NextResponse.json({ error: '请先添加职位描述' }, { status: 400 });
    }

    const dimensions = project.dimensions || DEFAULT_DIMENSIONS;

    await supabase
      .from('candidates')
      .update({ status: 'scoring' })
      .eq('id', candidateId);

    const claude = getClaudeClient();
    const message = await claudeWithRetry(() => claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1500,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: buildScorePrompt(project.job_description, dimensions) + JSON.stringify(candidate.parsed_data),
        },
      ],
    }));

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    const scoreData = extractAndParseJSON(responseText);
    if (!scoreData) {
      throw new Error('评分解析失败');
    }

    await supabase
      .from('candidates')
      .update({
        ai_scores: scoreData.scores,
        ai_score_reasons: scoreData.reasons,
        ai_summary: scoreData.summary,
        highlights: scoreData.highlights || [],
        status: 'ready',
      })
      .eq('id', candidateId);

    return NextResponse.json({ success: true, scores: scoreData });
  } catch (error: any) {
    if (candidateId) {
      try {
        const supabase = createAdminClient();
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: error.message || '评分失败' })
          .eq('id', candidateId);
      } catch {}
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
