import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { extractTextFromFile } from '@/lib/parsers';
import { getClaudeClient } from '@/lib/claude/client';
import { PARSE_RESUME_PROMPT, buildScorePrompt } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractJSON } from '@/lib/utils';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const { user, error: authError } = await requireAuth();
    if (authError) return authError;

    const { candidateId } = await request.json();
    if (!candidateId) {
      return NextResponse.json({ error: '缺少 candidateId' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Fetch candidate and verify ownership
    const { data: candidate } = await supabase
      .from('candidates')
      .select('*, projects!inner(user_id, job_description, dimensions)')
      .eq('id', candidateId)
      .single();

    if (!candidate) {
      return NextResponse.json({ error: '候选人不存在' }, { status: 404 });
    }

    if ((candidate as any).projects.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    // Reset status
    await supabase
      .from('candidates')
      .update({ status: 'parsing', error_message: null })
      .eq('id', candidateId);

    let rawText = candidate.raw_text;

    // If no raw_text, re-download from storage and extract
    if (!rawText) {
      const { data: fileData, error: dlError } = await supabase.storage
        .from('resumes')
        .download(candidate.file_url);

      if (dlError || !fileData) {
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: '无法下载原始文件' })
          .eq('id', candidateId);
        return NextResponse.json({ error: '无法下载原始文件' }, { status: 500 });
      }

      const buffer = Buffer.from(await fileData.arrayBuffer());
      rawText = await extractTextFromFile(buffer, candidate.file_type);

      if (!rawText || rawText.trim().length < 10) {
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: '无法从文件中提取有效文本' })
          .eq('id', candidateId);
        return NextResponse.json({ error: '无法从文件中提取有效文本' }, { status: 500 });
      }

      await supabase
        .from('candidates')
        .update({ raw_text: rawText })
        .eq('id', candidateId);
    }

    // Parse with Claude
    const claude = getClaudeClient();
    const message = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      temperature: 0,
      messages: [{ role: 'user', content: PARSE_RESUME_PROMPT + rawText }],
    });

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    const jsonStr = extractJSON(responseText);
    if (!jsonStr) {
      await supabase
        .from('candidates')
        .update({ status: 'error', error_message: 'AI解析返回格式异常' })
        .eq('id', candidateId);
      return NextResponse.json({ error: 'AI解析返回格式异常' }, { status: 500 });
    }

    const parsedData = JSON.parse(jsonStr);

    // Score if JD exists
    const project = (candidate as any).projects;
    let aiScores = null;
    let aiScoreReasons = null;
    let aiSummary = null;
    let highlights: string[] = [];

    if (project.job_description) {
      await supabase
        .from('candidates')
        .update({ status: 'scoring' })
        .eq('id', candidateId);

      const dimensions = project.dimensions || DEFAULT_DIMENSIONS;
      const scoreMessage = await claude.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: buildScorePrompt(project.job_description, dimensions) + JSON.stringify(parsedData),
          },
        ],
      });

      const scoreText = scoreMessage.content[0].type === 'text' ? scoreMessage.content[0].text : '';
      const scoreJsonStr = extractJSON(scoreText);
      if (scoreJsonStr) {
        const scoreData = JSON.parse(scoreJsonStr);
        aiScores = scoreData.scores;
        aiScoreReasons = scoreData.reasons;
        aiSummary = scoreData.summary;
        highlights = scoreData.highlights || [];
      }
    }

    await supabase
      .from('candidates')
      .update({
        parsed_data: parsedData,
        ai_scores: aiScores,
        ai_score_reasons: aiScoreReasons,
        ai_summary: aiSummary,
        highlights,
        status: 'ready',
        error_message: null,
      })
      .eq('id', candidateId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Resume retry error:', error);

    // Try to update status to error
    try {
      const supabase = createAdminClient();
      const { candidateId } = await (error as any)._body?.json?.() || {};
      if (candidateId) {
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: error.message })
          .eq('id', candidateId);
      }
    } catch {}

    return NextResponse.json(
      { error: error.message || '重试失败' },
      { status: 500 }
    );
  }
}
