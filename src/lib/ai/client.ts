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
// 可通过环境变量覆盖（不同账号开通的模型不同，如 qwen-max-latest 需单独授权）
export const MODELS = {
  primary: process.env.QWEN_PRIMARY_MODEL || 'qwen-max',
  fast: process.env.QWEN_FAST_MODEL || 'qwen-turbo',
  // 带联网搜索的版本
  search: process.env.QWEN_SEARCH_MODEL || 'qwen-max-latest',
} as const;
