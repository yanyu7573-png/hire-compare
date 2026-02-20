import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { extractTextFromFile } from '@/lib/parsers';
import { getClaudeClient, claudeWithRetry } from '@/lib/claude/client';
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

    // If a file was uploaded directly (from upload page retry), extract text from it
    if (!rawText && uploadedFile) {
      const buffer = Buffer.from(await uploadedFile.arrayBuffer());
      const fileType = uploadedFile.type && uploadedFile.type !== 'application/octet-stream'
        ? uploadedFile.type
        : uploadedFile.name;
      rawText = await extractTextFromFile(buffer, fileType);

      if (rawText && rawText.trim().length >= 10) {
        await supabase
          .from('candidates')
          .update({ raw_text: rawText })
          .eq('id', candidateId);
      }
    }

    // If still no raw_text, try downloading from storage as last resort
    if (!rawText) {
      const { data: fileData, error: dlError } = await supabase.storage
        .from('resumes')
        .download(candidate.file_url);

      if (!dlError && fileData) {
        const buffer = Buffer.from(await fileData.arrayBuffer());
        rawText = await extractTextFromFile(buffer, candidate.file_type);

        if (rawText && rawText.trim().length >= 10) {
          await supabase
            .from('candidates')
            .update({ raw_text: rawText })
            .eq('id', candidateId);
        }
      }
    }

    if (!rawText || rawText.trim().length < 10) {
      await supabase
        .from('candidates')
        .update({ status: 'error', error_message: '无法获取文件内容，请重新上传' })
        .eq('id', candidateId);
      return NextResponse.json({ error: '无法获取文件内容，请重新上传' }, { status: 500 });
    }

    // Parse with Claude
    const claude = getClaudeClient();
    const message = await claudeWithRetry(() => claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1500,
      temperature: 0,
      messages: [{ role: 'user', content: PARSE_RESUME_PROMPT + rawText }],
    }));

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    const parsedData = extractAndParseJSON(responseText);
    if (!parsedData) {
      await supabase
        .from('candidates')
        .update({ status: 'error', error_message: 'AI解析返回格式异常' })
        .eq('id', candidateId);
      return NextResponse.json({ error: 'AI解析返回格式异常' }, { status: 500 });
    }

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
      const scoreMessage = await claudeWithRetry(() => claude.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 1500,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: buildScorePrompt(project.job_description, dimensions) + JSON.stringify(parsedData),
          },
        ],
      }));

      const scoreText = scoreMessage.content[0].type === 'text' ? scoreMessage.content[0].text : '';
      const scoreData = extractAndParseJSON(scoreText);
      if (scoreData) {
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
    if (candidateId) {
      try {
        const supabase = createAdminClient();
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: error.message || '重试失败' })
          .eq('id', candidateId);
      } catch {}
    }
    return NextResponse.json(
      { error: error.message || '重试失败' },
      { status: 500 }
    );
  }
}
