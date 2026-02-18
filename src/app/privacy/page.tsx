import Link from 'next/link';
import { LogoIcon } from '@/components/logo';

export default function PrivacyPage() {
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
        <h1 className="text-3xl font-bold text-gray-900 mb-8">隐私政策</h1>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600">
          <p className="text-sm text-gray-400">最后更新日期：2026年2月1日</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">1. 信息收集</h2>
          <p>我们收集您在使用 HireCompare 服务时提供的信息，包括：注册信息（邮箱、姓名）、上传的简历文件、职位描述等。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">2. 信息使用</h2>
          <p>我们使用收集的信息来提供、维护和改进我们的服务，包括 AI 简历解析、候选人评分和对比分析。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">3. 数据安全</h2>
          <p>我们采用行业标准的加密技术和安全措施来保护您的数据。所有数据均通过行级安全策略（RLS）进行隔离。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">4. 数据共享</h2>
          <p>我们不会向第三方出售或分享您的个人数据。简历数据仅用于为您提供分析服务。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">5. 数据保留</h2>
          <p>您可以随时删除您的项目和候选人数据。账号注销后，我们将在30天内删除所有相关数据。</p>

          <h2 className="text-xl font-semibold text-gray-900 mt-8">6. 联系我们</h2>
          <p>如对隐私政策有任何疑问，请通过 support@hirecompare.com 联系我们。</p>
        </div>
      </main>
    </div>
  );
}
