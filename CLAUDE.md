# HireCompare 项目记忆

> 这是项目的"长期记忆"。在本项目里运行 Claude 时会自动读取它。
> 两位协作者共享同一份(随 git 同步),用来保证双方的 Claude 行为一致。

## 这是什么项目

HireCompare —— 一个 AI 驱动的**简历 / 候选人对比工具**。用户上传多份简历,系统用 AI 解析、打分、对比,并能导出报告。面向招聘场景。

## 协作方式(重要)

- **双人共创**,两人各用各自的 Claude 账号,各自电脑开发。
- 走 **GitHub PR 流程**:每人在自己分支开发 → push → 提 Pull Request → 互相 review → 合并到 `main`。
- **不要直接往 `main` 推代码,统一走分支 + PR。** 详细日常流程见 [[COLLABORATION.md]]。
- GitHub 仓库:`github.com/yanyu7573-png/hire-compare`
- 数据库:两人共用同一个 Neon 云库(`.env.local` 已配好),本地开发无需 Docker。

## 技术栈

- **框架**:Next.js 16 (App Router) + React 19 + TypeScript
- **样式**:Tailwind CSS v4 + shadcn/ui (radix-ui) + lucide-react 图标
- **数据库**:Prisma 7 + PostgreSQL(Supabase)
- **认证**:NextAuth v5 (beta) + bcryptjs
- **支付**:微信支付 v3、支付宝(国内);相关代码在 `api/payment`、`api/webhooks`
- **文件解析**:pdf-parse、mammoth(docx)—— 在 `src/lib/parsers`
- **导出**:xlsx、docx、jspdf —— 在 `src/lib/export`
- **校验**:zod

## AI 提供方(注意有两套)

- **国际版**:Anthropic Claude API(`ANTHROPIC_API_KEY`)
- **国内版**:阿里云百炼 DashScope / 通义千问(`DASHSCOPE_API_KEY`),通过 OpenAI 兼容接口调用。
  - 模型映射见 `src/lib/ai/client.ts`:`primary: qwen-max`、`fast: qwen-turbo`、`search: qwen-max-latest`
- AI 调用入口:`src/lib/ai/client.ts`;提示词在 `src/lib/claude/prompts.ts`、`chat-prompt.ts`
- AI 相关 API 路由:`src/app/api/ai/`(compare / enhance-jd / research / score)、`src/app/api/chat/`

## 目录结构速览

```
src/
  app/
    (auth)/        登录、注册、忘记/重置密码
    (dashboard)/   主应用:projects / billing / settings
    api/           后端路由:ai, chat, payment, webhooks, projects,
                   candidates, comparisons, resumes, auth, admin, export, profile
  components/      UI 组件(ui, landing, chat, projects, resumes, comparison, billing)
  lib/             ai, claude(提示词), parsers, export
  hooks/  types/
prisma/            schema.prisma(模型:User, Project, Candidate, Order, Comparison)
```

## 常用命令

```bash
npm run dev      # 本地开发 http://localhost:3000
npm run build    # 生产构建
npm run lint     # ESLint 检查
```

## 部署

- **国际版**:Vercel(项目里有 `.vercel`)
- **国内版**:Docker + Nginx + 阿里云 OSS,CI/CD 见 `.github/workflows/deploy-china.yml`、`scripts/setup-server.sh`

## 约定与偏好

- 回复和注释用**中文**。
- 提交信息沿用现有风格:`feat: ...` / `fix: ...`(可中文描述)。
- 改动数据库结构时,记得更新 `prisma/schema.prisma` 并生成迁移。
- 环境变量参考 `.env.example` / `.env.china.example`,真实密钥放 `.env.local`(已被 git 忽略,不要提交)。
