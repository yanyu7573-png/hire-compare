import { NextRequest, NextResponse } from 'next/server';
import { ai, MODELS } from '@/lib/ai/client';
import { PARSE_JD_PROMPT } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { error: authError } = await requireAuth();
    if (authError) return authError;
    const body = await request.json();
    const { action, text } = body;

    if (action === 'parse_jd') {
      const response = await ai.chat.completions.create({
        model: MODELS.primary,
        max_tokens: 2048,
        messages: [{ role: 'user', content: PARSE_JD_PROMPT + text }],
      });

      const responseText = response.choices[0]?.message?.content || '';
      const parsed = extractAndParseJSON(responseText);
      if (!parsed) {
        throw new Error('解析失败');
      }

      return NextResponse.json({ parsed });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
