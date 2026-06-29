'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { PLAN_LIMITS, QUOTA_PACKS } from '@/lib/constants';
import { usePlanCheck } from '@/hooks/use-plan-check';
import { toast } from 'sonner';
import { Check, Crown, Users, Loader2, QrCode, ShoppingCart, Sparkles } from 'lucide-react';
import type { PlanTier } from '@/types';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

const PLAN_ORDER: PlanTier[] = ['free', 'basic', 'pro', 'enterprise'];

interface PaymentInfo {
  orderId: string;
  wechat_qrcode: string;
  alipay_qrcode: string;
  label: string;
  totalYuan: number;
}

function FeatureRow({ enabled, label }: { enabled: boolean; label: string }) {
  return (
    <li className={`flex items-center gap-2 ${!enabled ? 'text-gray-400' : ''}`}>
      {enabled ? (
        <Check className="h-4 w-4 text-green-500 shrink-0" />
      ) : (
        <span className="h-4 w-4 text-center text-gray-300 shrink-0">&#10007;</span>
      )}
      {label}
    </li>
  );
}

export default function BillingPage() {
  const router = useRouter();
  const {
    tier: currentTier, usedCount, maxQuota, remaining, bonusQuota,
    isExpired, expiresAt, loading: planLoading,
  } = usePlanCheck();
  const [loading, setLoading] = useState<string | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [months, setMonths] = useState(1);
  const [pollStatus, setPollStatus] = useState<'idle' | 'checking' | 'timeout'>('idle');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPolling = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Poll payment status with exponential backoff (2s → 10s, max 10 minutes)
  useEffect(() => {
    if (!dialogOpen || !paymentInfo) {
      stopPolling();
      setPollStatus('idle');
      return;
    }

    const startTime = Date.now();
    const MAX_POLL_MS = 10 * 60 * 1000;
    let interval = 2000;
    const orderId = paymentInfo.orderId;

    async function poll() {
      if (Date.now() - startTime > MAX_POLL_MS) {
        setPollStatus('timeout');
        setDialogOpen(false);
        setPaymentInfo(null);
        toast.error('支付超时，请重新下单');
        return;
      }
      setPollStatus('checking');
      try {
        const res = await fetch('/api/payment/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId }),
        });
        const data = await res.json();
        if (data.status === 'paid') {
          stopPolling();
          setPollStatus('idle');
          setDialogOpen(false);
          setPaymentInfo(null);
          toast.success('支付成功！');
          router.refresh();
          return;
        }
      } catch {
        // Network error — continue polling
      }
      // Exponential backoff: 2s → 4s → ... → 10s max
      interval = Math.min(interval * 1.3, 10000);
      timeoutRef.current = setTimeout(poll, interval);
    }

    timeoutRef.current = setTimeout(poll, interval);
    return stopPolling;
  }, [dialogOpen, paymentInfo, stopPolling]);

  async function handleUpgrade(tier: PlanTier) {
    setLoading(tier);
    try {
      const res = await fetch('/api/payment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'plan', tier, months }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || '创建订单失败');
        return;
      }
      setPaymentInfo({
        orderId: data.orderId,
        wechat_qrcode: data.wechat_qrcode,
        alipay_qrcode: data.alipay_qrcode,
        label: `${PLAN_LIMITS[tier].label} - ${months}个月`,
        totalYuan: PLAN_LIMITS[tier].price_monthly * months,
      });
      setDialogOpen(true);
    } catch {
      toast.error('网络错误，请重试');
    } finally {
      setLoading(null);
    }
  }

  async function handleBuyQuota(packIndex: number) {
    const pack = QUOTA_PACKS[packIndex];
    setLoading(`quota_${packIndex}`);
    try {
      const res = await fetch('/api/payment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'quota', quotaAmount: pack.amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || '创建订单失败');
        return;
      }
      setPaymentInfo({
        orderId: data.orderId,
        wechat_qrcode: data.wechat_qrcode,
        alipay_qrcode: data.alipay_qrcode,
        label: `额度包 - ${pack.amount} 个额度`,
        totalYuan: pack.price,
      });
      setDialogOpen(true);
    } catch {
      toast.error('网络错误，请重试');
    } finally {
      setLoading(null);
    }
  }

  const usagePercent = maxQuota > 0 ? Math.round((usedCount / maxQuota) * 100) : 0;

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold mb-2">订阅管理</h1>
      <p className="text-gray-500 mb-6">
        当前套餐：
        <Badge variant="secondary" className="ml-2">
          <Crown className="h-3 w-3 mr-1" />
          {PLAN_LIMITS[currentTier].label}
        </Badge>
        {expiresAt && !isExpired && (
          <span className="ml-3 text-sm">
            到期时间：{format(new Date(expiresAt), 'yyyy-MM-dd')}
          </span>
        )}
        {isExpired && (
          <Badge variant="destructive" className="ml-2">
            已过期
          </Badge>
        )}
      </p>

      {/* Usage Card */}
      <Card className="mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            额度使用
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">
              {currentTier === 'free' ? '已使用（永久额度）' : '本周已使用'}
            </span>
            <span className="text-sm font-medium">{usedCount} / {maxQuota}</span>
          </div>
          <Progress value={usagePercent} className="h-2 mb-1" />
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">
              剩余 {remaining} 个额度
              {bonusQuota > 0 && `（含购买额度 ${bonusQuota} 个）`}
            </p>
            {currentTier !== 'free' && (
              <p className="text-xs text-gray-400">每周重置</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quota Packs */}
      <Card className="mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            购买额度包
          </CardTitle>
          <CardDescription>一次性额度，不随每周重置清零，用完为止</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {QUOTA_PACKS.map((pack, i) => (
              <div key={i} className="border rounded-lg p-4 text-center">
                <p className="text-lg font-bold">{pack.amount} 额度</p>
                <p className="text-2xl font-bold text-gray-900 my-1">¥{pack.price}</p>
                <p className="text-xs text-gray-400 mb-3">
                  ¥{(pack.price / pack.amount).toFixed(1)}/个
                </p>
                <Button
                  size="sm"
                  className="w-full"
                  variant="outline"
                  onClick={() => handleBuyQuota(i)}
                  disabled={loading === `quota_${i}`}
                >
                  {loading === `quota_${i}` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : '购买'}
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Month selector */}
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm text-gray-600">购买时长：</span>
        {[1, 3, 6, 12].map((m) => (
          <Button
            key={m}
            size="sm"
            variant={months === m ? 'default' : 'outline'}
            onClick={() => setMonths(m)}
          >
            {m} 个月
          </Button>
        ))}
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        {PLAN_ORDER.map((tier) => {
          const plan = PLAN_LIMITS[tier];
          const isCurrent = tier === currentTier && !isExpired;
          const isDowngrade = !isExpired && PLAN_ORDER.indexOf(tier) < PLAN_ORDER.indexOf(currentTier);

          return (
            <Card
              key={tier}
              className={isCurrent ? 'border-blue-500 border-2' : ''}
            >
              <CardHeader>
                <CardTitle className="text-lg">{plan.label}</CardTitle>
                <CardDescription>
                  <span className="text-2xl font-bold text-gray-900">
                    ¥{plan.price_monthly * months}
                  </span>
                  <span className="text-gray-500">/{months}月</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-500 shrink-0" />
                    {tier === 'free'
                      ? `${plan.total_quota} 个永久额度`
                      : `${plan.weekly_quota} 个/周`}
                  </li>
                  <FeatureRow enabled={plan.jd_enhance} label="AI 智能优化 JD" />
                  <FeatureRow enabled={plan.dimension_recommend} label="AI 推荐维度" />
                  <FeatureRow enabled={plan.custom_weights} label="自定义权重" />
                  <FeatureRow enabled={plan.export} label="导出报告" />
                  <FeatureRow enabled={plan.web_research} label="网络调研" />
                  <FeatureRow enabled={plan.ai_chat} label="AI 对话助手" />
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
                    {loading === tier ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        处理中...
                      </>
                    ) : isExpired && tier === currentTier ? '续费' : isDowngrade ? '降级' : '升级'}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Payment QR Code Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) {
          stopPolling();
          setPaymentInfo(null);
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              扫码支付
            </DialogTitle>
            <DialogDescription>
              {paymentInfo && (
                <>
                  {paymentInfo.label}，
                  共 <span className="font-bold text-gray-900">¥{paymentInfo.totalYuan}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {paymentInfo && (
            <Tabs defaultValue="wechat" className="w-full">
              <TabsList className="w-full">
                <TabsTrigger value="wechat" className="flex-1">微信支付</TabsTrigger>
                <TabsTrigger value="alipay" className="flex-1">支付宝</TabsTrigger>
              </TabsList>
              <TabsContent value="wechat">
                <div className="flex flex-col items-center py-4">
                  <img
                    src={paymentInfo.wechat_qrcode}
                    alt="微信支付二维码"
                    className="w-56 h-56 border rounded-lg"
                  />
                  <p className="text-sm text-gray-500 mt-3">请使用微信扫码支付</p>
                </div>
              </TabsContent>
              <TabsContent value="alipay">
                <div className="flex flex-col items-center py-4">
                  <img
                    src={paymentInfo.alipay_qrcode}
                    alt="支付宝二维码"
                    className="w-56 h-56 border rounded-lg"
                  />
                  <p className="text-sm text-gray-500 mt-3">请使用支付宝扫码支付</p>
                </div>
              </TabsContent>
              <div className="flex items-center justify-center gap-2 text-sm text-gray-400 mt-2">
                <Loader2 className="h-3 w-3 animate-spin" />
                {pollStatus === 'checking' ? '正在确认支付...' : '等待扫码支付...'}
              </div>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
