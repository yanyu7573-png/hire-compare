import { NextRequest, NextResponse } from 'next/server';
import { getClaudeClient } from '@/lib/claude/client';
import { PARSE_JD_PROMPT } from '@/lib/claude/prompts';
import { requireAuth } from '@/lib/api-auth';
import { extractJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { error: authError } = await requireAuth();
    if (authError) return authError;
    const body = await request.json();
    const { action, text } = body;

    const claude = getClaudeClient();

    if (action === 'parse_jd') {
      const message = await claude.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 2048,
        messages: [
          { role: 'user', content: PARSE_JD_PROMPT + text },
        ],
      });

      const responseText = message.content[0].type === 'text' ? message.content[0].text : '';
      const jsonStr = extractJSON(responseText);
      if (!jsonStr) {
        throw new Error('解析失败');
      }

      return NextResponse.json({ parsed: JSON.parse(jsonStr) });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
