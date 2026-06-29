import OpenAI from 'openai';

// 懒初始化：避免构建期因缺少 env var 而报错
let _ai: OpenAI | null = null;

export function getAI(): OpenAI {
  if (!_ai) {
    _ai = new OpenAI({
      apiKey: process.env.DASHSCOPE_API_KEY!,
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    });
  }
  return _ai;
}

// 保留 `ai` 作为 getter 的代理，兼容现有调用方
export const ai = new Proxy({} as OpenAI, {
  get(_target, prop) {
    return (getAI() as any)[prop];
  },
});

// 模型映射：claude-sonnet → qwen-max, claude-haiku → qwen-turbo
export const MODELS = {
  primary: 'qwen-max',
  fast: 'qwen-turbo',
  // 带联网搜索的版本
  search: 'qwen-max-latest',
} as const;
