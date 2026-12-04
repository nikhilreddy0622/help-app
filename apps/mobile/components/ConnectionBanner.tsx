import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react-native';
import { LOADER } from '@help/ui-tokens';
import { colors, shadowMd } from '@/lib/theme';
import { isConnected, netStatus } from '@/lib/netStatus';
import { Mark } from './Logo';
import { T } from './ui/Text';

export function useNetStatus() {
  return useSyncExternalStore(netStatus.subscribe, netStatus.get, netStatus.get);
}

/** Small, non-blocking pill at the top: offline / can't reach the server / slow load ("Connecting…"). */
export function ConnectionBanner() {
  const insets = useSafeAreaInsets();
  const net = useNetStatus();
  const fetching = useIsFetching();
  const qc = useQueryClient();
  const [slow, setSlow] = useState(false);

  // "Connecting…" only once loads have been running for 4s straight (cold start, weak signal).
  useEffect(() => {
    if (!fetching) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [fetching > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const offline = !net.deviceOnline;
  const unreachable = net.deviceOnline && !net.serverReachable;
  const kind = offline ? 'offline' : unreachable ? 'unreachable' : slow && isConnected(net) ? 'slow' : null;

  const dot = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (kind === null) return;
    const half = LOADER.durationMs / 2;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(dot, { toValue: LOADER.dotMinOpacity, duration: half, useNativeDriver: false }),
      Animated.timing(dot, { toValue: 1, duration: half, useNativeDriver: false }),
    ]));
    a.start();
    return () => a.stop();
  }, [kind, dot]);

  if (!kind) return null;
  const hasSaved = qc.getQueryCache().getAll().some((q) => q.state.data !== undefined);
  const suffix = hasSaved ? ' · showing saved data' : '';
  const label = kind === 'offline' ? `You're offline${suffix}`
    : kind === 'unreachable' ? `Can't reach help${suffix}`
      : 'Connecting…';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 6, left: 0, right: 0, alignItems: 'center', zIndex: 1000 }}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" accessibilityLabel={label}
        style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 8, paddingRight: 14, borderRadius: 999, backgroundColor: kind === 'slow' ? colors.white : colors.navy }, shadowMd]}>
        {kind === 'slow' ? <Mark size={20} dotOpacity={dot} /> : <WifiOff size={16} color="#fff" style={{ marginLeft: 4 }} />}
        <T v="caption" weight={600} color={kind === 'slow' ? colors.text : '#fff'}>{label}</T>
      </View>
    </View>
  );
}
