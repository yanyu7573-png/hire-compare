import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { extractTextFromFile } from '@/lib/parsers';
import { getClaudeClient } from '@/lib/claude/client';
import { PARSE_RESUME_PROMPT } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractJSON } from '@/lib/utils';

export const maxDuration = 300;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'];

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

    // Server-side file validation
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: '文件大小不能超过 10MB' }, { status: 400 });
    }

    const fileExt = file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_TYPES.includes(file.type) && !['pdf', 'docx', 'doc'].includes(fileExt || '')) {
      return NextResponse.json({ error: '仅支持 PDF 和 Word 格式' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Extract text from file
    const buffer = Buffer.from(await file.arrayBuffer());
    // Use file name extension as fallback for MIME type detection
    const fileType = file.type && file.type !== 'application/octet-stream' ? file.type : file.name;
    const rawText = await extractTextFromFile(buffer, fileType);

    if (!rawText || rawText.trim().length < 10) {
      throw new Error('无法从文件中提取有效文本');
    }

    // Update status to parsing
    await supabase
      .from('candidates')
      .update({ status: 'parsing', raw_text: rawText })
      .eq('id', candidateId);

    // Parse with Claude
    const claude = getClaudeClient();
    const message = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: PARSE_RESUME_PROMPT + rawText,
        },
      ],
    });

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
    const jsonStr = extractJSON(responseText);
    if (!jsonStr) {
      throw new Error('AI解析返回格式异常');
    }

    const parsedData = JSON.parse(jsonStr);

    // Get project JD and dimensions for scoring — also verify ownership
    const { data: project } = await supabase
      .from('projects')
      .select('job_description, dimensions, user_id')
      .eq('id', projectId)
      .single();

    if (!project || project.user_id !== user!.id) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    let aiScores = null;
    let aiScoreReasons = null;
    let aiSummary = null;
    let highlights: string[] = [];

    if (project?.job_description) {
      // Score the candidate
      await supabase
        .from('candidates')
        .update({ status: 'scoring' })
        .eq('id', candidateId);

      const { buildScorePrompt } = await import('@/lib/claude/prompts');
      const { DEFAULT_DIMENSIONS } = await import('@/lib/constants');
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

    // Update candidate with all parsed data
    await supabase
      .from('candidates')
      .update({
        parsed_data: parsedData,
        ai_scores: aiScores,
        ai_score_reasons: aiScoreReasons,
        ai_summary: aiSummary,
        highlights,
        status: 'ready',
      })
      .eq('id', candidateId);

    return NextResponse.json({ success: true, parsedData });
  } catch (error: any) {
    console.error('Resume parse error:', error);
    if (candidateId) {
      try {
        const supabase = createAdminClient();
        await supabase
          .from('candidates')
          .update({ status: 'error', error_message: error.message || '解析失败' })
          .eq('id', candidateId);
      } catch {}
    }
    return NextResponse.json(
      { error: error.message || '解析失败' },
      { status: 500 }
    );
  }
}
