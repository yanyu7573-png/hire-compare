import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ai, MODELS } from '@/lib/ai/client';
import { buildScorePrompt } from '@/lib/claude/prompts';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const { user, error: authError } = await requireAuth();
    if (authError) return authError;

    const { candidateIds, projectId } = await request.json();

    if (!candidateIds?.length || !projectId) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { job_description: true, dimensions: true, user_id: true },
    });

    if (!project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }
    if (project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }
    if (!project.job_description) {
      return NextResponse.json({ error: '请先添加职位描述' }, { status: 400 });
    }

    const dimensions = (project.dimensions as any) || DEFAULT_DIMENSIONS;

    // Only score candidates that actually belong to this project
    const candidates = await db.candidate.findMany({
      where: { id: { in: candidateIds }, project_id: projectId },
    });

    if (!candidates?.length) {
      return NextResponse.json({ message: '没有找到候选人' });
    }

    const results = [];

    for (const candidate of candidates) {
      try {
        await db.candidate.update({ where: { id: candidate.id }, data: { status: 'scoring' } });

        const response = await ai.chat.completions.create({
          model: MODELS.primary,
          max_tokens: 1500,
          temperature: 0,
          messages: [
            {
              role: 'user',
              content:
                buildScorePrompt(project.job_description, dimensions) +
                JSON.stringify(candidate.parsed_data),
            },
          ],
        });

        const text = response.choices[0]?.message?.content || '';
        const scoreData = extractAndParseJSON(text);
        if (scoreData) {
          await db.candidate.update({
            where: { id: candidate.id },
            data: {
              ai_scores: scoreData.scores,
              ai_score_reasons: scoreData.reasons,
              ai_summary: scoreData.summary,
              highlights: scoreData.highlights || [],
              status: 'ready',
            },
          });
          results.push({ id: candidate.id, success: true });
        } else {
          // 评分结果解析失败：标记 error 并可重试，避免卡在 scoring 状态
          await db.candidate.update({
            where: { id: candidate.id },
            data: { status: 'error', error_message: 'AI 评分失败，请点击重试' },
          });
          results.push({ id: candidate.id, success: false, error: 'AI 评分结果解析失败' });
        }
      } catch (err: any) {
        await db.candidate.update({
          where: { id: candidate.id },
          data: { status: 'error', error_message: err.message },
        });
        results.push({ id: candidate.id, success: false, error: err.message });
      }
    }

    return NextResponse.json({ results });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
