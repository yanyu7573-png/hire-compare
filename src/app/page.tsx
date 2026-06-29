import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Upload, BarChart3, Download, Zap, Shield, Users, ArrowRight, Check, Sparkles } from 'lucide-react';
import { LogoIcon } from '@/components/logo';
import { LandingMobileNav } from '@/components/layout/landing-mobile-nav';
import { StatsCounter } from '@/components/landing/stats-counter';
import { PLAN_LIMITS } from '@/lib/constants';

const features = [
  {
    icon: Upload,
    title: '批量上传',
    description: '支持PDF和Word格式，拖拽上传多份简历，AI自动解析提取关键信息',
    gradient: 'from-blue-400 to-blue-500',
  },
  {
    icon: BarChart3,
    title: '智能对比',
    description: '多维度可视化对比表格，自定义权重评分，一目了然找到最佳候选人',
    gradient: 'from-blue-500 to-blue-600',
  },
  {
    icon: Zap,
    title: 'AI 评分',
    description: '基于通义千问大模型的智能评分系统，结合职位描述精准匹配候选人能力',
    gradient: 'from-sky-400 to-blue-500',
  },
  {
    icon: Download,
    title: '导出报告',
    description: '一键导出PDF或Excel报告，方便团队共享决策和归档备查',
    gradient: 'from-blue-600 to-blue-700',
  },
  {
    icon: Shield,
    title: '数据安全',
    description: '所有数据加密存储，严格的行级权限控制，保护候选人隐私',
    gradient: 'from-slate-500 to-blue-500',
  },
  {
    icon: Users,
    title: '网络调研',
    description: '企业版支持自动调研候选人公开信息，全方位了解候选人背景',
    gradient: 'from-sky-500 to-blue-600',
  },
];

const plans = [
  {
    name: PLAN_LIMITS.free.label, price: String(PLAN_LIMITS.free.price_monthly), highlight: false,
    features: [
      { text: `${PLAN_LIMITS.free.total_quota} 个候选人永久额度`, isNew: false },
      { text: 'AI 解析评分', isNew: false },
      { text: '基础对比表格', isNew: false },
      { text: '不限项目数', isNew: false },
    ],
  },
  {
    name: PLAN_LIMITS.basic.label, price: String(PLAN_LIMITS.basic.price_monthly), highlight: false,
    features: [
      { text: `${PLAN_LIMITS.basic.weekly_quota} 个候选人/周`, isNew: false },
      { text: 'AI 智能优化 JD', isNew: true },
      { text: 'AI 推荐评分维度', isNew: true },
      { text: '自定义权重', isNew: true },
      { text: '不限项目数', isNew: false },
    ],
  },
  {
    name: PLAN_LIMITS.pro.label, price: String(PLAN_LIMITS.pro.price_monthly), highlight: true,
    features: [
      { text: `${PLAN_LIMITS.pro.weekly_quota} 个候选人/周`, isNew: false },
      { text: '导出 PDF / Excel', isNew: true },
      { text: 'AI 对话助手', isNew: true },
      { text: '包含基础版全部功能', isNew: false },
      { text: '优先技术支持', isNew: false },
    ],
  },
  {
    name: PLAN_LIMITS.enterprise.label, price: String(PLAN_LIMITS.enterprise.price_monthly), highlight: false,
    features: [
      { text: `${PLAN_LIMITS.enterprise.weekly_quota} 个候选人/周`, isNew: false },
      { text: '网络调研功能', isNew: true },
      { text: 'AI 高级模型 (Sonnet)', isNew: true },
      { text: '包含专业版全部功能', isNew: false },
      { text: '专属技术支持', isNew: false },
    ],
  },
];

const steps = [
  { step: '01', title: '创建项目', desc: '粘贴职位描述，AI自动提取关键需求' },
  { step: '02', title: '上传简历', desc: '拖拽上传PDF/Word简历，支持批量处理' },
  { step: '03', title: '查看对比', desc: '多维度评分表格，调整权重实时排序' },
];

const faqs = [
  {
    q: '支持哪些简历格式？',
    a: '目前支持 PDF 和 Word（.docx）格式的简历文件，单个文件不超过 10MB。支持批量上传，一次最多处理 10 份简历。',
  },
  {
    q: 'AI 评分的准确性如何？',
    a: '我们使用阿里云通义千问大模型进行简历解析和评分，AI 会综合考虑候选人的教育背景、工作经历、技能匹配度等多个维度，结合您的职位描述进行精准评估。',
  },
  {
    q: '免费版有什么限制？',
    a: '免费版提供 10 个候选人的永久额度，包含 AI 解析评分和基础对比表格功能。如需更多额度、AI 优化 JD、自定义权重等高级功能，可升级到付费套餐。',
  },
  {
    q: '数据安全如何保障？',
    a: '所有数据采用 SSL 加密传输，存储在阿里云中国大陆数据中心，符合《个人信息保护法》（PIPL）相关要求。简历文件仅用于为您提供分析服务，不会与第三方共享。',
  },
  {
    q: '支持哪些付款方式？',
    a: '支持微信支付和支付宝，均可扫码完成支付，无需绑定银行卡。',
  },
  {
    q: '可以随时取消订阅吗？',
    a: '是的，所有付费套餐均支持随时取消。取消后您仍可使用当前计费周期内的所有付费功能，到期后自动降级为免费版。',
  },
  {
    q: '与北森、Moka 等 ATS 有什么区别？',
    a: 'HireCompare 专注于 AI 驱动的简历对比评分，5 分钟即可上手，无需漫长的企业级部署和培训。特别适合初创公司、猎头和 HR 独立完成批量简历筛选场景，价格透明按月付费，无隐性费用。',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#fafbfc]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-100">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16 px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoIcon className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight">HireCompare</span>
          </Link>
          <div className="hidden sm:flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" className="text-gray-600 hover:text-gray-900">
                登录
              </Button>
            </Link>
            <Link href="/register">
              <Button className="bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white shadow-sm">
                免费开始
              </Button>
            </Link>
          </div>
          <LandingMobileNav />
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/80 via-transparent to-transparent" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-blue-400/10 rounded-full blur-3xl" />
        <div className="relative max-w-4xl mx-auto text-center px-6 pt-24 pb-20">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 text-blue-600 text-sm font-medium mb-8 border border-blue-100">
            <Zap className="h-3.5 w-3.5" />
            AI 驱动，智能高效
          </div>
          <h1 className="text-4xl md:text-[56px] font-extrabold text-gray-900 mb-6 leading-tight tracking-tight">
            让简历筛选
            <span className="bg-gradient-to-r from-blue-600 to-sky-400 bg-clip-text text-transparent">
              快 10 倍
            </span>
          </h1>
          <p className="text-lg md:text-xl text-gray-500 mb-10 max-w-2xl mx-auto leading-relaxed">
            上传简历，AI 自动解析评分。多维度可视化对比，
            <br className="hidden md:block" />
            自定义权重排序，帮助你快速找到最佳候选人。
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/register">
              <Button size="lg" className="bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white text-base px-8 h-12 shadow-lg shadow-blue-500/25">
                免费开始使用
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-gray-400">无需信用卡 &middot; 免费 10 个候选人额度 &middot; 支持微信/支付宝</p>
          <div className="mt-6 flex items-center justify-center gap-4 flex-wrap">
            {['🇨🇳 国内大模型驱动', '🔒 数据存储中国大陆', '📱 手机号一键登录', '💳 微信/支付宝支付'].map((item) => (
              <span key={item} className="text-xs text-gray-400 bg-white border border-gray-100 rounded-full px-3 py-1 shadow-sm">{item}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 px-6">
        <div className="max-w-4xl mx-auto">
          <StatsCounter />
        </div>
      </section>

      {/* Product Screenshot Placeholder */}
      <section className="py-10 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-100 overflow-hidden shadow-lg shadow-blue-100/50">
            <div className="flex items-center gap-2 px-4 py-3 bg-white/60 border-b border-blue-100">
              <div className="flex gap-1.5">
                <span className="w-3 h-3 rounded-full bg-red-400" />
                <span className="w-3 h-3 rounded-full bg-yellow-400" />
                <span className="w-3 h-3 rounded-full bg-green-400" />
              </div>
              <span className="text-xs text-gray-400 ml-2">HireCompare - 候选人对比</span>
            </div>
            <div className="h-[320px] flex items-center justify-center text-gray-400 text-sm">
              <div className="text-center">
                <BarChart3 className="h-16 w-16 mx-auto mb-4 text-blue-300" />
                <p className="text-gray-400">产品截图展示区域</p>
                <p className="text-xs text-gray-300 mt-1">AI 驱动的多维度候选人对比分析</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <p className="text-sm font-semibold text-blue-600 text-center mb-3 tracking-wide">使用流程</p>
          <h2 className="text-3xl font-bold text-center mb-14 text-gray-900">三步完成候选人筛选</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {steps.map((s) => (
              <div key={s.step} className="text-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white text-lg font-bold mb-5 shadow-lg shadow-blue-500/20">
                  {s.step}
                </div>
                <h3 className="text-lg font-semibold mb-2 text-gray-900">{s.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Competitive Comparison */}
      <section className="py-16 px-6 bg-gradient-to-b from-blue-50/40 to-transparent">
        <div className="max-w-3xl mx-auto">
          <p className="text-sm font-semibold text-blue-600 text-center mb-3 tracking-wide">对比传统工具</p>
          <h2 className="text-2xl font-bold text-center mb-10 text-gray-900">为什么选择 HireCompare？</h2>
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-4 text-gray-500 font-medium w-1/3">功能</th>
                  <th className="py-3 px-4 text-center font-semibold text-blue-600">HireCompare</th>
                  <th className="py-3 px-4 text-center text-gray-400 font-medium">北森 / Moka</th>
                  <th className="py-3 px-4 text-center text-gray-400 font-medium">Excel 手工</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['上手时间', '< 5 分钟', '数周培训', '即时（但低效）'],
                  ['AI 评分', '✅ 自动', '❌ 无', '❌ 无'],
                  ['多维度对比', '✅ 可视化', '⚠️ 基础', '❌ 手动'],
                  ['价格', '从 ¥0 起', '数万/年', '免费但耗时'],
                  ['手机号登录', '✅', '✅', '—'],
                  ['微信/支付宝', '✅', '⚠️ 企业对公', '—'],
                  ['数据合规', '✅ PIPL', '✅', '⚠️ 本地风险'],
                ].map(([feature, hc, bei, excel]) => (
                  <tr key={feature} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <td className="py-3 px-4 text-gray-700 font-medium">{feature}</td>
                    <td className="py-3 px-4 text-center text-green-600 font-medium">{hc}</td>
                    <td className="py-3 px-4 text-center text-gray-400">{bei}</td>
                    <td className="py-3 px-4 text-center text-gray-400">{excel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <p className="text-sm font-semibold text-blue-600 text-center mb-3 tracking-wide">核心功能</p>
          <h2 className="text-3xl font-bold text-center mb-14 text-gray-900">强大而简洁的功能</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group p-6 rounded-2xl border border-gray-100 bg-white hover:shadow-lg hover:shadow-gray-100/80 hover:border-gray-200 transition-all duration-300"
              >
                <div className={`inline-flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br ${feature.gradient} mb-4`}>
                  <feature.icon className="h-5 w-5 text-white" />
                </div>
                <h3 className="text-base font-semibold mb-2 text-gray-900">{feature.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-sm font-semibold text-blue-600 text-center mb-3 tracking-wide">定价方案</p>
          <h2 className="text-3xl font-bold text-center mb-4 text-gray-900">选择适合你的套餐</h2>
          <p className="text-center text-gray-500 mb-14">所有套餐均包含 AI 解析和对比功能</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl p-6 transition-all duration-300 ${
                  plan.highlight
                    ? 'bg-gradient-to-b from-blue-600 to-blue-700 text-white shadow-xl shadow-blue-500/25 scale-[1.02]'
                    : 'bg-white border border-gray-200 hover:shadow-lg hover:border-gray-300'
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-400 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                    推荐
                  </span>
                )}
                <h3 className={`text-sm font-semibold ${plan.highlight ? 'text-blue-100' : 'text-gray-500'}`}>
                  {plan.name}
                </h3>
                <div className="mt-3 mb-6">
                  <span className="text-sm align-top">¥</span>
                  <span className="text-4xl font-extrabold">{plan.price}</span>
                  <span className={`text-sm ${plan.highlight ? 'text-blue-200' : 'text-gray-400'}`}>/月</span>
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((f) => (
                    <li key={f.text} className="flex items-start gap-2.5 text-sm">
                      {f.isNew ? (
                        <Sparkles className={`h-4 w-4 mt-0.5 shrink-0 ${plan.highlight ? 'text-sky-300' : 'text-sky-500'}`} />
                      ) : (
                        <Check className={`h-4 w-4 mt-0.5 shrink-0 ${plan.highlight ? 'text-blue-200' : 'text-blue-500'}`} />
                      )}
                      <span className={`${plan.highlight ? 'text-blue-50' : 'text-gray-600'} ${f.isNew ? 'font-medium' : ''}`}>
                        {f.text}
                        {f.isNew && !plan.highlight && (
                          <span className="ml-1.5 text-[10px] font-semibold text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded">NEW</span>
                        )}
                        {f.isNew && plan.highlight && (
                          <span className="ml-1.5 text-[10px] font-semibold text-white bg-white/20 px-1.5 py-0.5 rounded">NEW</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link href="/register" className="block">
                  <Button
                    className={`w-full ${
                      plan.highlight
                        ? 'bg-white text-blue-600 hover:bg-blue-50 font-semibold'
                        : 'bg-gray-900 text-white hover:bg-gray-800'
                    }`}
                  >
                    开始使用
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <p className="text-sm font-semibold text-blue-600 text-center mb-3 tracking-wide">常见问题</p>
          <h2 className="text-3xl font-bold text-center mb-14 text-gray-900">FAQ</h2>
          <Accordion type="single" collapsible className="w-full">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left text-base font-medium text-gray-900 hover:text-blue-600">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-gray-600 leading-relaxed">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6">
        <div className="max-w-3xl mx-auto text-center bg-gradient-to-r from-blue-600 to-sky-500 rounded-3xl p-12 shadow-xl shadow-blue-500/20">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">
            准备好提升招聘效率了吗？
          </h2>
          <p className="text-blue-100 mb-8">免费注册，立即体验 AI 驱动的简历对比分析</p>
          <Link href="/register">
            <Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50 text-base px-8 h-12 font-semibold shadow-lg">
              免费开始使用
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-12 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <LogoIcon className="h-6 w-6" />
                <span className="text-sm font-semibold text-gray-700">HireCompare</span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">
                AI 驱动的简历对比分析平台，帮助招聘团队高效筛选候选人。
              </p>
            </div>

            {/* Product */}
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-3">产品</p>
              <ul className="space-y-2 text-sm text-gray-500">
                <li><Link href="/#features" className="hover:text-gray-700">功能介绍</Link></li>
                <li><Link href="/#pricing" className="hover:text-gray-700">定价方案</Link></li>
                <li><Link href="/register" className="hover:text-gray-700">免费注册</Link></li>
              </ul>
            </div>

            {/* Legal */}
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-3">法律</p>
              <ul className="space-y-2 text-sm text-gray-500">
                <li><Link href="/privacy" className="hover:text-gray-700">隐私政策</Link></li>
                <li><Link href="/terms" className="hover:text-gray-700">服务条款</Link></li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-3">联系我们</p>
              <ul className="space-y-2 text-sm text-gray-500">
                <li>support@hirecompare.com</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-100 pt-6 flex flex-col md:flex-row items-center justify-between gap-2">
            <p className="text-sm text-gray-400">&copy; 2026 HireCompare. All rights reserved.</p>
            <p className="text-xs text-gray-300">
              {/* 上线后替换为真实备案号 */}
              沪ICP备XXXXXXXX号 &nbsp;|&nbsp; 沪公网安备XXXXXXXX号
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
