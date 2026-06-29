import { db } from '@/lib/db';

/**
 * 订单支付成功后，更新订单状态并激活用户套餐/额度
 * 微信和支付宝回调共用此逻辑
 */
export async function activateOrder(order: any) {
  const now = new Date();

  // 标记当前订单为已支付
  await db.order.update({
    where: { id: order.id },
    data: { status: 'paid', paid_at: now },
  });

  // 取消同一笔购买的另一种支付方式订单（W/A 互为兄弟单）
  const baseNo = order.out_trade_no.slice(0, -1);
  const siblingPostfix = order.out_trade_no.endsWith('W') ? 'A' : 'W';
  await db.order.updateMany({
    where: {
      out_trade_no: `${baseNo}${siblingPostfix}`,
      status: 'pending',
    },
    data: { status: 'expired' },
  });

  if (order.order_type === 'quota') {
    // 额度包：累加 bonus_quota
    const profile = await db.user.findUnique({
      where: { id: order.user_id },
      select: { bonus_quota: true },
    });

    await db.user.update({
      where: { id: order.user_id },
      data: {
        bonus_quota: (profile?.bonus_quota ?? 0) + (order.quota_amount || 0),
      },
    });
  } else {
    // 套餐订阅：更新套餐等级和到期时间
    const profile = await db.user.findUnique({
      where: { id: order.user_id },
      select: { plan_tier: true, plan_expires_at: true },
    });

    // 如果当前套餐未过期，从到期日往后延；否则从今天算
    let baseDate = now;
    if (profile?.plan_expires_at) {
      const existingExpiry = new Date(profile.plan_expires_at);
      if (existingExpiry > now) baseDate = existingExpiry;
    }

    const newExpiry = new Date(baseDate);
    newExpiry.setMonth(newExpiry.getMonth() + order.months);

    const nextResetAt = new Date(now);
    nextResetAt.setDate(nextResetAt.getDate() + 7);

    await db.user.update({
      where: { id: order.user_id },
      data: {
        plan_tier: order.plan_tier,
        plan_expires_at: newExpiry,
        quota_used: 0,
        quota_reset_at: nextResetAt,
      },
    });
  }
}
