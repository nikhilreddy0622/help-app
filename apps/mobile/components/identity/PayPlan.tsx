import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alert';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, RefreshCw, ShieldCheck } from 'lucide-react-native';
import type { SubscriptionPlanDto } from '@help/types';
import { api, errorMessage } from '@/lib/api';
import { feel } from '@/lib/feel';
import { colors } from '@/lib/theme';
import { Button, Press, Skeleton, T } from '../ui';

const rupees = (p: number) => `₹${(p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/**
 * Choose a plan and pay. While PAYMENTS_MODE=demo the server activates the plan instantly with a demo payment
 * (no money moves); with Razorpay live, `onRazorpay` hands over to the real checkout screen.
 */
export function PayPlan({ onPaid, onRazorpay }: { onPaid: () => void; onRazorpay: () => void }) {
  const qc = useQueryClient();
  const plansQ = useQuery({ queryKey: ['plans'], queryFn: () => api.subscriptions.plans(), staleTime: 300_000 });
  const modeQ = useQuery({ queryKey: ['pay-mode'], queryFn: () => api.subscriptions.mode(), staleTime: 60_000, refetchOnMount: 'always' });
  const plans = (plansQ.data ?? []).slice().sort((a, b) => (a.interval === 'MONTHLY' ? -1 : 1) - (b.interval === 'MONTHLY' ? -1 : 1));
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!pick && plans[0]) setPick(plans[0].id); }, [plans, pick]);
  const chosen = plans.find((p) => p.id === pick);
  const monthly = plans.find((p) => p.interval === 'MONTHLY');

  const pay = async () => {
    if (!chosen) return;
    if (modeQ.data?.mode !== 'demo') { onRazorpay(); return; }
    setBusy(true);
    try {
      await api.subscriptions.demoPay(chosen.id);
      await qc.invalidateQueries();
      feel.success();
      onPaid();
    } catch (e) {
      feel.warn();
      Alert.alert('Payment', errorMessage(e));
    } finally { setBusy(false); }
  };

  if (!plansQ.data) return <View style={{ gap: 10 }}><Skeleton h={76} r={18} /><Skeleton h={76} r={18} /></View>;
  return (
    <View style={{ gap: 14 }}>
      {plans.map((p: SubscriptionPlanDto) => {
        const on = p.id === pick;
        const save = p.interval === 'YEARLY' && monthly ? monthly.pricePaise * 12 - p.pricePaise : 0;
        return (
          <Press key={p.id} onPress={() => setPick(p.id)} feedback="select" accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${p.name}, ${rupees(p.pricePaise)}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 2, borderColor: on ? colors.ink : colors.border, backgroundColor: colors.white }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.ink : colors.borderStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.ink : 'transparent' }}>
              {on ? <Check size={13} color="#fff" strokeWidth={3} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <T weight={700}>{p.interval === 'MONTHLY' ? 'Monthly' : 'Yearly'}</T>
              <T v="caption">{p.interval === 'MONTHLY' ? 'Renews every month' : save > 0 ? `You save ${rupees(save)} a year` : 'Renews every year'}</T>
            </View>
            <T display weight={700} style={{ fontSize: 20 }}>{rupees(p.pricePaise)}<T v="caption">{p.interval === 'MONTHLY' ? ' /month' : ' /year'}</T></T>
          </Press>
        );
      })}
      <View style={{ gap: 8, paddingHorizontal: 4 }}>
        <Row icon={<RefreshCw size={15} color={colors.textSubtle} />} text="Autopay: renews by itself, cancel any time" />
        <Row icon={<ShieldCheck size={15} color={colors.textSubtle} />} text="No commission on your work, ever" />
      </View>
      {modeQ.data?.mode === 'demo' ? (
        <View style={{ borderRadius: 14, backgroundColor: colors.warningBg, paddingHorizontal: 14, paddingVertical: 10 }}>
          <T v="caption" color={colors.warningFg}>Demo payment: no money is taken. Real payments start soon.</T>
        </View>
      ) : null}
      <Button size="lg" title={chosen ? `Pay ${rupees(chosen.pricePaise)} and go live` : 'Choose a plan'} loading={busy} disabled={!chosen} onPress={pay} />
    </View>
  );
}

function Row({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{icon}<T v="caption" color={colors.textSubtle}>{text}</T></View>;
}
