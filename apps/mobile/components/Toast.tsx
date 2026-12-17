import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Info, WifiOff } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { T } from './ui/Text';

type Kind = 'success' | 'error' | 'info' | 'offline';
interface Item { id: number; kind: Kind; title: string; body?: string }

let items: Item[] = [];
let seq = 0;
const subs = new Set<(i: Item[]) => void>();
const emit = () => subs.forEach((f) => f(items));

function show(kind: Kind, title: string, body?: string) {
  // Same message twice in a row: keep one.
  if (items.some((i) => i.title === title && i.body === body)) return;
  const id = ++seq;
  items = [...items.slice(-2), { id, kind, title, body }];
  emit();
  if (kind === 'success') feel.success(); else if (kind === 'error' || kind === 'offline') feel.warn(); else feel.tap();
  setTimeout(() => dismiss(id), kind === 'error' ? 4500 : 2800);
}
function dismiss(id: number) { items = items.filter((i) => i.id !== id); emit(); }

/** In-app messages: slide in from the top in the app's own look. Use instead of system alerts for news ("Saved", "Couldn't send"). */
export const toast = {
  success: (title: string, body?: string) => show('success', title, body),
  error: (title: string, body?: string) => show('error', title, body),
  info: (title: string, body?: string) => show('info', title, body),
  offline: () => show('offline', "You're offline", 'We will keep trying when you are back online.'),
};

const ICON: Record<Kind, (c: string) => React.ReactNode> = {
  success: (c) => <CheckCircle2 size={20} color={c} />,
  error: (c) => <AlertCircle size={20} color={c} />,
  info: (c) => <Info size={20} color={c} />,
  offline: (c) => <WifiOff size={20} color={c} />,
};
const ACCENT: Record<Kind, string> = { success: '#8FE0AE', error: '#FF9B85', info: '#FFC56B', offline: '#FFC56B' };

/** Mounted once at the root. */
export function ToastHost() {
  const [list, setList] = useState<Item[]>(items);
  const insets = useSafeAreaInsets();
  useEffect(() => { subs.add(setList); return () => { subs.delete(setList); }; }, []);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, alignItems: 'center', gap: 8, zIndex: 1000, elevation: 1000 }}>
      {/* One at a time: a newer message replaces the old one, so nothing slides or jumps around. */}
      {list.slice(-1).map((t) => (
        <Animated.View key={t.id} entering={FadeIn.duration(180).easing(Easing.out(Easing.quad))} exiting={FadeOut.duration(140)}
          style={{ width: '100%', maxWidth: 520 }}>
          <Pressable onPress={() => dismiss(t.id)} accessibilityRole="alert" accessibilityLabel={`${t.title}${t.body ? `. ${t.body}` : ''}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.ink, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16,
              shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
            {ICON[t.kind](ACCENT[t.kind])}
            <View style={{ flex: 1, gap: 1 }}>
              <T weight={600} color="#fff" style={{ fontSize: 15 }}>{t.title}</T>
              {t.body ? <T color="#CFC6B8" style={{ fontSize: 13, lineHeight: 18 }}>{t.body}</T> : null}
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}
