import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Apple from 'expo-apple-authentication';
import { radius } from '@/lib/theme';

/** Apple's own button (required by Apple's design rules). Hidden where Sign in with Apple is unavailable. */
export function AppleButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const [ok, setOk] = useState(false);
  useEffect(() => { if (Platform.OS === 'ios') Apple.isAvailableAsync().then(setOk).catch(() => setOk(false)); }, []);
  if (!ok) return null;
  return (
    <View pointerEvents={disabled ? 'none' : 'auto'} style={{ opacity: disabled ? 0.6 : 1 }}>
      <Apple.AppleAuthenticationButton
        buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={Apple.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={radius.md}
        style={{ width: '100%', height: 54 }}
        onPress={onPress}
      />
    </View>
  );
}
