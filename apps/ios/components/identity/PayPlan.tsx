import React from 'react';
import { View } from 'react-native';
import { Button, T } from '../ui';
import { colors } from '@/lib/theme';

/**
 * iOS app: no plans or prices are sold in the iPhone app (App Store rules), and the app does not point anywhere
 * else to buy. The profile is saved; it shows in search once the account has an active plan.
 */
export function PayPlan({ onPaid }: { onPaid: () => void; onRazorpay: () => void }) {
  return (
    <View style={{ gap: 14 }}>
      <T color={colors.textSubtle}>Your profile is saved. It shows in search once your account has an active plan.</T>
      <Button size="lg" title="Continue" onPress={onPaid} />
    </View>
  );
}
