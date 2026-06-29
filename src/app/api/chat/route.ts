import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { ai } from '@/lib/ai/client';
import { buildChatSystemPrompt } from '@/lib/claude/chat-prompt';
import type { PlanTier, PageContext, ChatMessage } from '@/types';

// 聊天模型映射（按套餐）
const CHAT_MODEL: Record<PlanTier, string> = {
  free: '',
  basic: 'qwen-turbo',
  pro: 'qwen-turbo',
  enterprise: 'qwen-max',
};

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new Response(JSON.stringify({ error: '请先登录' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const profile = await db.user.findUnique({
      where: { id: session.user.id },
      select: { plan_tier: true, plan_expires_at: true },
    });

    const rawTier = (profile?.plan_tier || 'free') as PlanTier;
    const isExpired =
      rawTier !== 'free' && profile?.plan_expires_at
        ? new Date(profile.plan_expires_at) < new Date()
        : false;
    const tier = isExpired ? ('free' as PlanTier) : rawTier;

    const model = CHAT_MODEL[tier];
    if (!model) {
      return new Response(
        JSON.stringify({ error: 'AI 对话功能需要升级到专业版或以上套餐' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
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

    const stream = await ai.chat.completions.create({
      model,
      max_tokens: 2048,
      stream: true,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    });

    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content || '';
            if (text) {
              const sseChunk = `data: ${JSON.stringify({ text })}\n\n`;
              controller.enqueue(encoder.encode(sseChunk));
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
