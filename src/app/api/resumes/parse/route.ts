import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { extractTextFromFile } from '@/lib/parsers';
import { getClaudeClient } from '@/lib/claude/client';
import { PARSE_RESUME_PROMPT } from '@/lib/claude/prompts';

export const maxDuration = 60; // Vercel timeout: 60s (Hobby plan max)

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const candidateId = formData.get('candidateId') as string;
    const projectId = formData.get('projectId') as string;

    if (!file || !candidateId) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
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
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('AI解析返回格式异常');
    }

    const parsedData = JSON.parse(jsonMatch[0]);

    // Get project JD and dimensions for scoring
    const { data: project } = await supabase
      .from('projects')
      .select('job_description, dimensions')
      .eq('id', projectId)
      .single();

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
      const scoreJson = scoreText.match(/\{[\s\S]*\}/);
      if (scoreJson) {
        const scoreData = JSON.parse(scoreJson[0]);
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
    return NextResponse.json(
      { error: error.message || '解析失败' },
      { status: 500 }
    );
  }
}
