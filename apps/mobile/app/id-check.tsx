import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Clock, CircleAlert } from 'lucide-react-native';
import { QueryBoundary, Screen } from '@/components/Screen';
import { Button, Card, ListSkeleton, T } from '@/components/ui';
import { api, errorMessage, kv, setKv } from '@/lib/api';
import { colors } from '@/lib/theme';

const KEY = 'help.idCheckRef';

/** ID check with DigiLocker: the professional shares their Aadhaar from DigiLocker; a matching name earns "ID verified". */
export default function IdCheckScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ ref?: string }>();
  const q = useQuery({ queryKey: ['id-check'], queryFn: () => api.providers.idCheck() });
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const checking = useRef(false);

  const finish = useCallback(async (ref?: string | null) => {
    const r = ref ?? (await kv(KEY));
    if (!r || checking.current) return;
    checking.current = true;
    try {
      const res = await api.providers.finishIdCheck(r);
      if (res.status === 'STARTED') { setWaiting(true); return; }
      setWaiting(false);
      await setKv(KEY, null);
      setNote(res.status === 'FAILED' ? res.reason ?? 'The check did not finish. Try again.' : null);
      await Promise.all([qc.invalidateQueries({ queryKey: ['id-check'] }), qc.invalidateQueries({ queryKey: ['my-provider'] })]);
    } catch (e) { setNote(errorMessage(e)); } finally { checking.current = false; }
  }, [qc]);

  // Back from DigiLocker: via the help:// link (params.ref) or by switching back to the app.
  useEffect(() => { if (params.ref) void finish(String(params.ref)); }, [params.ref, finish]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void finish(); });
    return () => sub.remove();
  }, [finish]);

  const start = async () => {
    setBusy(true); setNote(null);
    try {
      const { ref, url } = await api.providers.startIdCheck();
      await setKv(KEY, ref);
      setWaiting(true);
      await Linking.openURL(url);
    } catch (e) { setNote(errorMessage(e)); setWaiting(false); } finally { setBusy(false); }
  };

  return (
    <Screen title="ID check" contentStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
      <QueryBoundary q={q} skeleton={<ListSkeleton count={2} />}>
        {(s) => {
          if (s.identity === 'APPROVED') {
            return (
              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ShieldCheck size={20} color={colors.teal} /><T v="heading" color={colors.text}>Your ID is verified</T></View>
                <T v="caption">Your help card now shows "ID verified". Customers see only the badge, never your Aadhaar.</T>
                <Button kind="secondary" title="Done" onPress={() => router.back()} />
              </Card>
            );
          }
          if (s.identity === 'PENDING') {
            return (
              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Clock size={20} color={colors.textMuted} /><T v="heading" color={colors.text}>Under review</T></View>
                <T v="caption">Our team is checking your ID, usually within 2 days. If the name on your Aadhaar is different from your profile name, we compare them by hand. We will tell you when it is done.</T>
              </Card>
            );
          }
          return (
            <>
              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ShieldCheck size={20} color={colors.teal} /><T v="heading" color={colors.text}>Get "ID verified" on your help card</T></View>
                <T v="caption">People trust and contact verified professionals more. It takes about 2 minutes.</T>
                <View style={{ gap: 6 }}>
                  <T v="caption">1. Open DigiLocker and sign in with your Aadhaar number and the code sent to your phone</T>
                  <T v="caption">2. Tap Allow to share your Aadhaar with help</T>
                  <T v="caption">3. Come back here. If your name matches, the badge is added straight away</T>
                </View>
                <T v="caption" color={colors.textMuted}>We keep only that your ID was checked and the last 4 digits. No photo, address or date of birth, and nothing is shown to customers.</T>
              </Card>
              {note ? (
                <Card style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.warningBg }}>
                  <CircleAlert size={18} color={colors.warningFg} /><T v="caption" color={colors.warningFg} style={{ flex: 1 }}>{note}</T>
                </Card>
              ) : null}
              {s.available ? (
                waiting ? (
                  <View style={{ gap: 10 }}>
                    <T v="caption" color={colors.textMuted}>Finish in DigiLocker, then come back to this screen.</T>
                    <Button size="lg" title="I have finished in DigiLocker" loading={busy} onPress={() => finish()} />
                    <Button kind="ghost" title="Start again" onPress={start} />
                  </View>
                ) : <Button size="lg" title="Verify with DigiLocker" loading={busy} onPress={start} />
              ) : (
                <T v="caption" color={colors.textMuted}>Verifying with DigiLocker is coming soon. Meanwhile you can upload an ID document for our team to check.</T>
              )}
              <Button kind="secondary" title="Upload an ID document instead" onPress={() => router.push({ pathname: '/onboarding', params: { section: 'verification', edit: '1' } })} />
            </>
          );
        }}
      </QueryBoundary>
    </Screen>
  );
}
