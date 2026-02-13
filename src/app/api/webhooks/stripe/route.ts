import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import type { PlanTier } from '@/types';

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
}

function getPriceToTier(): Record<string, PlanTier> {
  return {
    [process.env.STRIPE_BASIC_PRICE_ID || '']: 'basic',
    [process.env.STRIPE_PRO_PRICE_ID || '']: 'pro',
    [process.env.STRIPE_ENTERPRISE_PRICE_ID || '']: 'enterprise',
  };
}

export async function POST(request: NextRequest) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 });
  }

  const supabase = createAdminClient();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const customerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      // Get subscription details
      const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
      const priceId = subscription.items.data[0]?.price.id;
      const tier = getPriceToTier()[priceId] || 'basic';

      // Find user by stripe customer ID
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single();

      if (profile) {
        await supabase.from('profiles').update({ plan_tier: tier }).eq('id', profile.id);

        const periodStart = (subscription as any).current_period_start;
        const periodEnd = (subscription as any).current_period_end;

        await supabase.from('subscriptions').upsert({
          user_id: profile.id,
          stripe_subscription_id: subscriptionId,
          plan_tier: tier,
          status: 'active',
          current_period_start: new Date(periodStart * 1000).toISOString(),
          current_period_end: new Date(periodEnd * 1000).toISOString(),
        }, { onConflict: 'user_id' });
      }
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const priceId = subscription.items.data[0]?.price.id;
      const tier = getPriceToTier()[priceId] || 'basic';
      const status = subscription.status === 'active' ? 'active' :
                     subscription.status === 'past_due' ? 'past_due' :
                     subscription.status === 'trialing' ? 'trialing' : 'canceled';

      const periodStart = (subscription as any).current_period_start;
      const periodEnd = (subscription as any).current_period_end;

      await supabase
        .from('subscriptions')
        .update({
          plan_tier: tier,
          status,
          current_period_start: new Date(periodStart * 1000).toISOString(),
          current_period_end: new Date(periodEnd * 1000).toISOString(),
        })
        .eq('stripe_subscription_id', subscription.id);

      // Also update profile tier
      const { data: sub } = await supabase
        .from('subscriptions')
        .select('user_id')
        .eq('stripe_subscription_id', subscription.id)
        .single();

      if (sub) {
        const newTier = status === 'active' ? tier : 'free';
        await supabase.from('profiles').update({ plan_tier: newTier }).eq('id', sub.user_id);
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await supabase
        .from('subscriptions')
        .update({ status: 'canceled' })
        .eq('stripe_subscription_id', subscription.id);

      const { data: sub } = await supabase
        .from('subscriptions')
        .select('user_id')
        .eq('stripe_subscription_id', subscription.id)
        .single();

      if (sub) {
        await supabase.from('profiles').update({ plan_tier: 'free' }).eq('id', sub.user_id);
      }
      break;
    }
  }

  return NextResponse.json({ received: true });
}
