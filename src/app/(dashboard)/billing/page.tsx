'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PLAN_LIMITS } from '@/lib/constants';
import { usePlanCheck } from '@/hooks/use-plan-check';
import { toast } from 'sonner';
import { Check, Crown, Users } from 'lucide-react';
import type { PlanTier } from '@/types';
import { useState } from 'react';

const PLAN_ORDER: PlanTier[] = ['free', 'basic', 'pro', 'enterprise'];

export default function BillingPage() {
  const { tier: currentTier, usedCount, maxTotal, remaining, loading: planLoading } = usePlanCheck();
  const [loading, setLoading] = useState<string | null>(null);

  async function handleUpgrade(tier: PlanTier) {
    setLoading(tier);
    toast.info('请配置支付渠道以启用在线支付。当前为演示模式。');
    setLoading(null);
  }

  const usagePercent = maxTotal > 0 ? Math.round((usedCount / maxTotal) * 100) : 0;

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold mb-2">订阅管理</h1>
      <p className="text-gray-500 mb-6">
        当前套餐：
        <Badge variant="secondary" className="ml-2">
          <Crown className="h-3 w-3 mr-1" />
          {PLAN_LIMITS[currentTier].label}
        </Badge>
      </p>

      {/* Usage Card */}
      <Card className="mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            使用情况
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">已使用候选人</span>
            <span className="text-sm font-medium">{usedCount} / {maxTotal}</span>
          </div>
          <Progress value={usagePercent} className="h-2 mb-1" />
          <p className="text-xs text-gray-400">
            剩余 {remaining} 个候选人额度
          </p>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-4 gap-4">
        {PLAN_ORDER.map((tier) => {
          const plan = PLAN_LIMITS[tier];
          const isCurrent = tier === currentTier;
          const isDowngrade = PLAN_ORDER.indexOf(tier) < PLAN_ORDER.indexOf(currentTier);

          return (
            <Card
              key={tier}
              className={isCurrent ? 'border-blue-500 border-2' : ''}
            >
              <CardHeader>
                <CardTitle className="text-lg">{plan.label}</CardTitle>
                <CardDescription>
                  <span className="text-2xl font-bold text-gray-900">
                    ¥{plan.price_monthly}
                  </span>
                  <span className="text-gray-500">/月</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-500" />
                    {plan.max_candidates_total} 个候选人额度
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-500" />
                    不限项目数
                  </li>
                  <li className={`flex items-center gap-2 ${!plan.custom_weights ? 'text-gray-400' : ''}`}>
                    {plan.custom_weights ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <span className="h-4 w-4 text-center text-gray-300">&#10007;</span>
                    )}
                    自定义权重
                  </li>
                  <li className={`flex items-center gap-2 ${!plan.web_research ? 'text-gray-400' : ''}`}>
                    {plan.web_research ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <span className="h-4 w-4 text-center text-gray-300">&#10007;</span>
                    )}
                    网络调研
                  </li>
                  <li className={`flex items-center gap-2 ${!plan.export ? 'text-gray-400' : ''}`}>
                    {plan.export ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <span className="h-4 w-4 text-center text-gray-300">&#10007;</span>
                    )}
                    导出报告
                  </li>
                </ul>

                {isCurrent ? (
                  <Button className="w-full" disabled variant="outline">
                    当前套餐
                  </Button>
                ) : tier === 'free' ? null : (
                  <Button
                    className="w-full"
                    variant={isDowngrade ? 'outline' : 'default'}
                    onClick={() => handleUpgrade(tier)}
                    disabled={loading === tier}
                  >
                    {loading === tier ? '处理中...' : isDowngrade ? '降级' : '升级'}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
