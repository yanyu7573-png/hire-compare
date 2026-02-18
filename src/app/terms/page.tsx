import Link from 'next/link';
import { LogoIcon } from '@/components/logo';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#fafbfc]">
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100">
        <div className="max-w-4xl mx-auto flex items-center justify-between h-16 px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoIcon className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight">HireCompare</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">服务条款</h1>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600">
          <p className="text-sm text-gray-400">最后更新日期：2026年2月1日</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">1. 服务说明</h2>
          <p>HireCompare 是一个 AI 驱动的简历对比分析平台，帮助招聘团队高效筛选候选人。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">2. 使用规范</h2>
          <p>您同意合法使用本服务，不上传违法内容，不滥用 AI 服务资源。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">3. 付费服务</h2>
          <p>付费套餐按月计费，支持随时取消。取消后在当前计费周期结束前仍可使用付费功能。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">4. 免责声明</h2>
          <p>AI 评分结果仅供参考，不构成最终录用决策。用户应结合自身判断做出招聘决定。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">5. 知识产权</h2>
          <p>用户上传的简历数据归用户所有。HireCompare 平台的代码、设计和品牌归公司所有。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">6. 服务变更</h2>
          <p>我们保留修改服务条款的权利。重大变更将通过邮件通知用户。</p>
        </div>
      </main>
    </div>
  );
}
