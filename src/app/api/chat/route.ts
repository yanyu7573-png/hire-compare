import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getClaudeClient } from '@/lib/claude/client';
import { buildChatSystemPrompt } from '@/lib/claude/chat-prompt';
import { CHAT_MODEL } from '@/lib/constants';
import type { PlanTier, PageContext, ChatMessage } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return new Response(JSON.stringify({ error: '请先登录' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('plan_tier, plan_expires_at')
      .eq('id', user.id)
      .single();

    const rawTier = (profile?.plan_tier || 'free') as PlanTier;
    const isExpired = rawTier !== 'free' && profile?.plan_expires_at
      ? new Date(profile.plan_expires_at) < new Date()
      : false;
    const tier = isExpired ? 'free' as PlanTier : rawTier;

    if (!CHAT_MODEL[tier]) {
      return new Response(JSON.stringify({ error: 'AI 对话功能需要升级到专业版或以上套餐' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const model = CHAT_MODEL[tier];
    if (!model) {
      return new Response(JSON.stringify({ error: '无可用模型' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { messages, context } = (await request.json()) as {
      messages: ChatMessage[];
      context: PageContext;
    };

    if (!messages?.length) {
      return new Response(JSON.stringify({ error: '消息不能为空' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = buildChatSystemPrompt(context);
    const claude = getClaudeClient();

    const stream = claude.messages.stream({
      model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });

    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              const chunk = `data: ${JSON.stringify({ text: event.delta.text })}\n\n`;
              controller.enqueue(encoder.encode(chunk));
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (error: any) {
          const errorChunk = `data: ${JSON.stringify({ error: error.message })}\n\n`;
          controller.enqueue(encoder.encode(errorChunk));
          controller.close();
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
