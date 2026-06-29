import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ai, MODELS } from '@/lib/ai/client';
import { buildScorePrompt } from '@/lib/claude/prompts';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  let candidateId = '';
  try {
    const { user, error: authError } = await requireAuth();
    if (authError) return authError;

    const body = await request.json();
    candidateId = body.candidateId;
    const { projectId } = body;

    if (!candidateId || !projectId) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const candidate = await db.candidate.findUnique({
      where: { id: candidateId },
      include: { project: { select: { user_id: true, job_description: true, dimensions: true } } },
    });

    if (!candidate) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }
    if (candidate.project_id !== projectId || candidate.project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const project = candidate.project;
    if (!project.job_description) {
      return NextResponse.json({ error: '请先添加职位描述' }, { status: 400 });
    }

    const dimensions = (candidate.project.dimensions as any) || DEFAULT_DIMENSIONS;

    await db.candidate.update({
      where: { id: candidateId },
      data: { status: 'scoring' },
    });

    const response = await ai.chat.completions.create({
      model: MODELS.primary,
      max_tokens: 1500,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content:
            buildScorePrompt(project.job_description!, dimensions) +
            JSON.stringify(candidate.parsed_data),
        },
      ],
    });

    const responseText = response.choices[0]?.message?.content || '';
    const scoreData = extractAndParseJSON(responseText);
    if (!scoreData) {
      throw new Error('评分解析失败');
    }

    await db.candidate.update({
      where: { id: candidateId },
      data: {
        ai_scores: scoreData.scores,
        ai_score_reasons: scoreData.reasons,
        ai_summary: scoreData.summary,
        highlights: scoreData.highlights || [],
        status: 'ready',
      },
    });

    return NextResponse.json({ success: true, scores: scoreData });
  } catch (error: any) {
    if (candidateId) {
      try {
        await db.candidate.update({
          where: { id: candidateId },
          data: { status: 'error', error_message: error.message || '评分失败' },
        });
      } catch {}
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
