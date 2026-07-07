import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { extractTextFromFile } from '@/lib/parsers';
import { ai, MODELS } from '@/lib/ai/client';
import { PARSE_RESUME_PROMPT } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export const maxDuration = 300;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
];

export async function POST(request: NextRequest) {
  let candidateId = '';
  try {
    const { user, error: authError } = await requireAuth();
    if (authError) return authError;

    const formData = await request.formData();
    const file = formData.get('file') as File;
    candidateId = formData.get('candidateId') as string;
    const projectId = formData.get('projectId') as string;

    if (!file || !candidateId) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '文件大小不能超过 10MB' }, { status: 400 });
    }

    const fileExt = file.name.split('.').pop()?.toLowerCase();
    if (
      !ALLOWED_TYPES.includes(file.type) &&
      !['pdf', 'docx', 'doc'].includes(fileExt || '')
    ) {
      return NextResponse.json({ error: '仅支持 PDF 和 Word 格式' }, { status: 400 });
    }

    // Extract text from file
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileType =
      file.type && file.type !== 'application/octet-stream' ? file.type : file.name;
    const rawText = await extractTextFromFile(buffer, fileType);

    if (!rawText || rawText.trim().length < 10) {
      throw new Error('无法从文件中提取有效文本');
    }

    // Update status to parsing
    await db.candidate.update({
      where: { id: candidateId },
      data: { status: 'parsing', raw_text: rawText },
    });

    // Parse with Qwen
    const parseResponse = await ai.chat.completions.create({
      model: MODELS.primary,
      max_tokens: 1500,
      temperature: 0,
      messages: [{ role: 'user', content: PARSE_RESUME_PROMPT + rawText }],
    });

    const responseText = parseResponse.choices[0]?.message?.content || '';
    const parsedData = extractAndParseJSON(responseText);
    if (!parsedData) {
      throw new Error('AI解析返回格式异常');
    }

    // Get project JD and dimensions for scoring — also verify ownership
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { job_description: true, dimensions: true, user_id: true },
    });

    if (!project || project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    let aiScores = null;
    let aiScoreReasons = null;
    let aiSummary = null;
    let highlights: string[] = [];

    if (project?.job_description) {
      await db.candidate.update({
        where: { id: candidateId },
        data: { status: 'scoring' },
      });

      const { buildScorePrompt } = await import('@/lib/claude/prompts');
      const { DEFAULT_DIMENSIONS } = await import('@/lib/constants');
      const dimensions = (project.dimensions as any) || DEFAULT_DIMENSIONS;

      const scoreResponse = await ai.chat.completions.create({
        model: MODELS.primary,
        max_tokens: 1500,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content:
              buildScorePrompt(project.job_description, dimensions) +
              JSON.stringify(parsedData),
          },
        ],
      });

      const scoreText = scoreResponse.choices[0]?.message?.content || '';
      const scoreData = extractAndParseJSON(scoreText);
      if (scoreData) {
        aiScores = scoreData.scores;
        aiScoreReasons = scoreData.reasons;
        aiSummary = scoreData.summary;
        highlights = scoreData.highlights || [];
      }
    }

    // 若该项目有 JD（本应打分）却没拿到分数，说明评分失败，
    // 标记为 error 让用户能看到并重试，而不是静默置为 ready 后从对比中消失
    const scoringFailed = !!project?.job_description && !aiScores;

    // Update candidate with all parsed data
    await db.candidate.update({
      where: { id: candidateId },
      data: {
        parsed_data: parsedData,
        ai_scores: aiScores,
        ai_score_reasons: aiScoreReasons,
        ai_summary: aiSummary,
        highlights,
        status: scoringFailed ? 'error' : 'ready',
        error_message: scoringFailed ? 'AI 评分失败，请点击重试' : null,
      },
    });

    return NextResponse.json({ success: true, parsedData });
  } catch (error: any) {
    console.error('Resume parse error:', error);
    if (candidateId) {
      try {
        await db.candidate.update({
          where: { id: candidateId },
          data: { status: 'error', error_message: error.message || '解析失败' },
        });
      } catch {}
    }
    return NextResponse.json({ error: error.message || '解析失败' }, { status: 500 });
  }
}
