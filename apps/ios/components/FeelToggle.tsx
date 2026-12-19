import { Toggle } from '@/components/ui/Toggle';
import React, { useState } from 'react';
import { Volume2 } from 'lucide-react-native';
import { Row } from './Screen';
import { feelEnabled, setFeelEnabled } from '@/lib/feel';
import { colors } from '@/lib/theme';
import { View } from 'react-native';

/** Profile row: tap sounds and vibration on/off (on by default). */
export function FeelToggle() {
  const [on, setOn] = useState(feelEnabled());
  const flip = (v: boolean) => { setOn(v); void setFeelEnabled(v); };
  return (
    <Row icon={<View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><Volume2 size={18} color={colors.text} /></View>} label="Sounds and vibration" 
      right={<Toggle accessibilityLabel="Sounds and vibration" value={on} onValueChange={flip} trackColor={{ true: colors.live, false: colors.borderStrong }} thumbColor="#fff" />} />
  );
}
