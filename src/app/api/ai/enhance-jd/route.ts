import { NextRequest, NextResponse } from 'next/server';
import { ai, MODELS } from '@/lib/ai/client';
import { ENHANCE_JD_PROMPT } from '@/lib/claude/prompts';
import { requireAuth, requirePlanFeature } from '@/lib/api-auth';
import { extractAndParseJSON } from '@/lib/utils';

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

    const response = await ai.chat.completions.create({
      model: MODELS.search,
      // @ts-expect-error DashScope 扩展参数
      enable_search: true,
      max_tokens: 4096,
      temperature: 0,
      messages: [
        { role: 'user', content: ENHANCE_JD_PROMPT + jd_text },
      ],
    });

    const responseText = response.choices[0]?.message?.content || '';

    const result = extractAndParseJSON(responseText);
    if (!result) {
      throw new Error('AI 优化结果解析失败');
    }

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
