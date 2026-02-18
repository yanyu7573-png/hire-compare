import { NextRequest, NextResponse } from 'next/server';
import { getClaudeClient } from '@/lib/claude/client';
import { ENHANCE_JD_PROMPT } from '@/lib/claude/prompts';
import { requireAuth, requirePlanFeature } from '@/lib/api-auth';
import { extractJSON } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { tier, error: authError } = await requireAuth();
    if (authError) return authError;
    const planError = requirePlanFeature(tier, 'jd_enhance');
    if (planError) return planError;
    const { jd_text } = await request.json();

    if (!jd_text || !jd_text.trim()) {
      return NextResponse.json({ error: '请输入职位描述' }, { status: 400 });
    }

    const claude = getClaudeClient();

    const message = await claude.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      temperature: 0,
      tools: [
        {
          type: 'web_search_20250305' as any,
          name: 'web_search',
        },
      ],
      messages: [
        { role: 'user', content: ENHANCE_JD_PROMPT + jd_text },
      ],
    });

    // Extract text from response (may have multiple content blocks due to web_search)
    let responseText = '';
    for (const block of message.content) {
      if (block.type === 'text') {
        responseText += block.text;
      }
    }

    const jsonStr = extractJSON(responseText);
    if (!jsonStr) {
      throw new Error('AI 优化结果解析失败');
    }

    const result = JSON.parse(jsonStr);

    // Validate weights sum to 100
    const weights = result.suggested_weights;
    if (weights) {
      const keys = Object.keys(weights);
      const sum = keys.reduce((a: number, k: string) => a + Number(weights[k]), 0);
      if (sum !== 100) {
        const factor = 100 / sum;
        for (const key of keys) {
          weights[key] = Math.round(weights[key] * factor);
        }
        // Fix rounding errors
        const newSum = keys.reduce((a: number, k: string) => a + Number(weights[k]), 0);
        if (newSum !== 100) {
          weights[keys[0]] += 100 - newSum;
        }
      }
    }

    return NextResponse.json({
      enhanced_jd: result.enhanced_jd,
      suggested_dimensions: result.suggested_dimensions || [],
      suggested_weights: result.suggested_weights,
      industry_insights: result.industry_insights,
    });
  } catch (error: any) {
    console.error('Enhance JD error:', error);
    return NextResponse.json({ error: error.message || 'AI 优化失败' }, { status: 500 });
  }
}
