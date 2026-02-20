import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const maxDuration = 300;
import { getClaudeClient, claudeWithRetry } from '@/lib/claude/client';
import { buildScorePrompt } from '@/lib/claude/prompts';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { error: authError } = await requireAuth();
    if (authError) return authError;

    const { candidateIds, projectId } = await request.json();

    if (!candidateIds?.length || !projectId) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: project } = await supabase
      .from('projects')
      .select('job_description, dimensions')
      .eq('id', projectId)
      .single();

    if (!project?.job_description) {
      return NextResponse.json({ error: '请先添加职位描述' }, { status: 400 });
    }

    const dimensions = project.dimensions || DEFAULT_DIMENSIONS;

    const { data: candidates } = await supabase
      .from('candidates')
      .select('*')
      .in('id', candidateIds);

    if (!candidates?.length) {
      return NextResponse.json({ message: '没有找到候选人' });
    }

    const claude = getClaudeClient();
    const results = [];

    for (const candidate of candidates) {
      try {
        await supabase.from('candidates').update({ status: 'scoring' }).eq('id', candidate.id);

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

        const text = message.content[0].type === 'text' ? message.content[0].text : '';
        const scoreData = extractAndParseJSON(text);
        if (scoreData) {
          await supabase.from('candidates').update({
            ai_scores: scoreData.scores,
            ai_score_reasons: scoreData.reasons,
            ai_summary: scoreData.summary,
            highlights: scoreData.highlights || [],
            status: 'ready',
          }).eq('id', candidate.id);
          results.push({ id: candidate.id, success: true });
        }
      } catch (err: any) {
        await supabase.from('candidates').update({
          status: 'error',
          error_message: err.message,
        }).eq('id', candidate.id);
        results.push({ id: candidate.id, success: false, error: err.message });
      }
    }

    return NextResponse.json({ results });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
