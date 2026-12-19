import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Button } from './ui/Button';
import { T } from './ui/Text';

export interface DialogButton { text?: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }
interface Req { title: string; body?: string; buttons: DialogButton[] }

let current: Req | null = null;
const subs = new Set<(r: Req | null) => void>();
const set = (r: Req | null) => { current = r; subs.forEach((f) => f(r)); };

/** Ask the user something, in the app's own look. Same buttons shape as React Native's Alert. */
export function showDialog(title: string, body: string | undefined, buttons: DialogButton[]) {
  feel.tap();
  set({ title, body, buttons: buttons.length ? buttons : [{ text: 'OK' }] });
}

/** Promise form: resolves true when the main (non-cancel) button is pressed. */
export function confirmDialog(o: { title: string; body?: string; confirm: string; cancel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => showDialog(o.title, o.body, [
    { text: o.cancel ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: o.confirm, style: o.danger ? 'destructive' : 'default', onPress: () => resolve(true) },
  ]));
}

/** Mounted once at the root. */
export function DialogHost() {
  const [req, setReq] = useState<Req | null>(current);
  useEffect(() => { subs.add(setReq); return () => { subs.delete(setReq); }; }, []);
  if (!req) return null;
  const cancel = req.buttons.find((b) => b.style === 'cancel');
  const close = (b?: DialogButton) => { set(null); b?.onPress?.(); };
  // Main action last and widest; cancel as a quiet button.
  const ordered = [...req.buttons.filter((b) => b.style === 'cancel'), ...req.buttons.filter((b) => b.style !== 'cancel')];
  const stack = ordered.length > 2;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close(cancel)} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(150)} style={{ flex: 1, backgroundColor: 'rgba(23,20,15,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Pressable accessibilityLabel="Close" onPress={() => close(cancel)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <Animated.View entering={ZoomIn.springify().damping(18).stiffness(240)} accessibilityViewIsModal
          style={{ width: '100%', maxWidth: 400, backgroundColor: colors.white, borderRadius: 24, padding: 22, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <T display weight={700} style={{ fontSize: 19, lineHeight: 25 }}>{req.title}</T>
            {req.body ? <T color={colors.textSubtle} style={{ fontSize: 15, lineHeight: 21 }}>{req.body}</T> : null}
          </View>
          <View style={{ flexDirection: stack ? 'column-reverse' : 'row', gap: 10 }}>
            {ordered.map((b, i) => (
              <View key={i} style={stack ? undefined : { flex: 1 }}>
                <Button size="md" title={b.text ?? 'OK'}
                  kind={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'}
                  onPress={() => close(b)} />
              </View>
            ))}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}
