import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LayoutDashboard, Upload, BarChart3, Download, Zap, Shield, Users } from 'lucide-react';

const features = [
  {
    icon: Upload,
    title: '批量上传',
    description: '支持PDF和Word格式，一键上传多份简历，AI自动解析提取关键信息',
  },
  {
    icon: BarChart3,
    title: '智能对比',
    description: '多维度可视化对比表格，自定义权重评分，一目了然找到最佳候选人',
  },
  {
    icon: Zap,
    title: 'AI评分',
    description: '基于Claude AI的智能评分系统，结合职位描述精准匹配候选人',
  },
  {
    icon: Download,
    title: '导出报告',
    description: '一键导出PDF或Excel报告，方便团队共享和归档',
  },
  {
    icon: Shield,
    title: '数据安全',
    description: '所有数据加密存储，严格的权限控制，保护候选人隐私',
  },
  {
    icon: Users,
    title: '网络调研',
    description: 'Pro版支持自动调研候选人公开信息，全方位了解候选人',
  },
];

const plans = [
  { name: '免费版', price: '¥0', period: '/月', features: ['10个候选人额度', 'AI解析评分', '基础对比表格', '不限项目数'], highlight: false },
  { name: '基础版', price: '¥29', period: '/月', features: ['50个候选人额度', '自定义权重', '导出PDF/Excel', '不限项目数'], highlight: false },
  { name: '专业版', price: '¥79', period: '/月', features: ['200个候选人额度', '网络调研功能', '全部功能解锁', '不限项目数'], highlight: true },
  { name: '企业版', price: '¥199', period: '/月', features: ['1000个候选人额度', '优先技术支持', '全部功能解锁', '定制化服务'], highlight: false },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-2">
            <LayoutDashboard className="h-6 w-6 text-blue-600" />
            <span className="text-xl font-bold">HireCompare</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost">登录</Button>
            </Link>
            <Link href="/register">
              <Button>免费开始</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            AI驱动的简历对比分析平台
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            上传简历，AI自动解析。多维度可视化对比，自定义权重评分，帮助HR快速找到最佳候选人。
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/register">
              <Button size="lg" className="text-base px-8">
                免费开始使用
              </Button>
            </Link>
            <Link href="#features">
              <Button size="lg" variant="outline" className="text-base px-8">
                了解更多
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-gray-50 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">核心功能</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="border-0 shadow-sm">
                <CardContent className="pt-6">
                  <feature.icon className="h-10 w-10 text-blue-600 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-gray-600 text-sm">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">选择适合您的套餐</h2>
          <div className="grid md:grid-cols-4 gap-6">
            {plans.map((plan) => (
              <Card
                key={plan.name}
                className={plan.highlight ? 'border-blue-500 border-2 shadow-lg' : 'shadow-sm'}
              >
                <CardContent className="pt-6">
                  {plan.highlight && (
                    <span className="inline-block bg-blue-100 text-blue-700 text-xs font-medium px-2 py-1 rounded mb-3">
                      最受欢迎
                    </span>
                  )}
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  <div className="my-4">
                    <span className="text-3xl font-bold">{plan.price}</span>
                    <span className="text-gray-500">{plan.period}</span>
                  </div>
                  <ul className="space-y-2 mb-6">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center text-sm text-gray-600">
                        <span className="mr-2 text-green-500">&#10003;</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/register">
                    <Button
                      className="w-full"
                      variant={plan.highlight ? 'default' : 'outline'}
                    >
                      开始使用
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-4">
        <div className="max-w-6xl mx-auto text-center text-sm text-gray-500">
          <p>&copy; 2024 HireCompare. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
