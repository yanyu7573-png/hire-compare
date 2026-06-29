import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { downloadFile } from '@/lib/storage';
import { extractTextFromFile } from '@/lib/parsers';
import { ai, MODELS } from '@/lib/ai/client';
import { PARSE_RESUME_PROMPT, buildScorePrompt } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  let candidateId = '';
  try {
    const { user, error: authError } = await requireAuth();
    if (authError) return authError;

    const contentType = request.headers.get('content-type') || '';
    const isFormData = contentType.includes('multipart/form-data');

    let uploadedFile: File | null = null;

    if (isFormData) {
      const formData = await request.formData();
      candidateId = formData.get('candidateId') as string;
      uploadedFile = formData.get('file') as File | null;
    } else {
      const body = await request.json();
      candidateId = body.candidateId;
    }

    if (!candidateId) {
      return NextResponse.json({ error: '缺少 candidateId' }, { status: 400 });
    }

    const candidate = await db.candidate.findUnique({
      where: { id: candidateId },
      include: { project: { select: { user_id: true, job_description: true, dimensions: true } } },
    });

    if (!candidate) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    if (candidate.project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    await db.candidate.update({
      where: { id: candidateId },
      data: { status: 'parsing', error_message: null },
    });

    let rawText = candidate.raw_text;

    if (!rawText && uploadedFile) {
      const buffer = Buffer.from(await uploadedFile.arrayBuffer());
      const fileType =
        uploadedFile.type && uploadedFile.type !== 'application/octet-stream'
          ? uploadedFile.type
          : uploadedFile.name;
      rawText = await extractTextFromFile(buffer, fileType);

      if (rawText && rawText.trim().length >= 10) {
        await db.candidate.update({ where: { id: candidateId }, data: { raw_text: rawText } });
      }
    }

    if (!rawText) {
      const buffer = await downloadFile(candidate.file_url);
      if (buffer) {
        rawText = await extractTextFromFile(buffer, candidate.file_type);
        if (rawText && rawText.trim().length >= 10) {
          await db.candidate.update({ where: { id: candidateId }, data: { raw_text: rawText } });
        }
      }
    }

    if (!rawText || rawText.trim().length < 10) {
      await db.candidate.update({
        where: { id: candidateId },
        data: { status: 'error', error_message: '无法获取文件内容，请重新上传' },
      });
      return NextResponse.json({ error: '无法获取文件内容，请重新上传' }, { status: 500 });
    }

    const parseResponse = await ai.chat.completions.create({
      model: MODELS.primary,
      max_tokens: 1500,
      temperature: 0,
      messages: [{ role: 'user', content: PARSE_RESUME_PROMPT + rawText }],
    });

    const responseText = parseResponse.choices[0]?.message?.content || '';
    const parsedData = extractAndParseJSON(responseText);
    if (!parsedData) {
      await db.candidate.update({
        where: { id: candidateId },
        data: { status: 'error', error_message: 'AI解析返回格式异常' },
      });
      return NextResponse.json({ error: 'AI解析返回格式异常' }, { status: 500 });
    }

    const project = candidate.project;
    let aiScores = null;
    let aiScoreReasons = null;
    let aiSummary = null;
    let highlights: string[] = [];

    if (project.job_description) {
      await db.candidate.update({ where: { id: candidateId }, data: { status: 'scoring' } });

      const dimensions = (project.dimensions as any) || DEFAULT_DIMENSIONS;
      const scoreResponse = await ai.chat.completions.create({
        model: MODELS.primary,
        max_tokens: 1500,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content:
              buildScorePrompt(project.job_description, dimensions) + JSON.stringify(parsedData),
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

    await db.candidate.update({
      where: { id: candidateId },
      data: {
        parsed_data: parsedData,
        ai_scores: aiScores,
        ai_score_reasons: aiScoreReasons,
        ai_summary: aiSummary,
        highlights,
        status: 'ready',
        error_message: null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Resume retry error:', error);
    if (candidateId) {
      try {
        await db.candidate.update({
          where: { id: candidateId },
          data: { status: 'error', error_message: error.message || '重试失败' },
        });
      } catch {}
    }
    return NextResponse.json({ error: error.message || '重试失败' }, { status: 500 });
  }
}
