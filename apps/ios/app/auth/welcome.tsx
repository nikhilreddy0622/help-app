import React, { useCallback, useState } from 'react';
import { setStatusBarStyle } from 'expo-status-bar';
import { Dimensions, Pressable, ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowLeft, Mail, Phone } from 'lucide-react-native';
import { AppleButton } from '@/components/AppleButton';
import { Logo } from '@/components/Logo';
import { IdCard } from '@/components/identity/IdCard';
import { Button, T } from '@/components/ui';
import { colors } from '@/lib/theme';
import { api, errorMessage } from '@/lib/api';
import { googleIdToken } from '@/lib/google';
import { appleSignIn, GOOGLE_ON_IOS } from '@/lib/apple';
import { useFinishAuth } from '@/lib/useFinishAuth';


export default function Welcome() {
  const router = useRouter();
  const finish = useFinishAuth();
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => { setStatusBarStyle('light'); return () => setStatusBarStyle('dark'); }, []));

  const google = async () => {
    setBusy(true);
    try {
      const idToken = await googleIdToken();
      const r = await api.auth.google({ idToken, platform: 'ios' });
      await finish(r.tokens, r.me);
    } catch (e) {
      Alert.alert('Google sign-in', errorMessage(e));
    } finally { setBusy(false); }
  };

  // iOS app: Sign in with Apple comes first (App Store rule when other social sign-ins are offered).
  const apple = async () => {
    setBusy(true);
    try {
      const a = await appleSignIn();
      if (!a) return;
      const r = await api.auth.apple({ identityToken: a.identityToken, authorizationCode: a.authorizationCode, name: a.name, platform: 'ios' });
      await finish(r.tokens, r.me);
    } catch (e) {
      Alert.alert('Sign in with Apple', errorMessage(e));
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <SafeAreaView edges={['top']} style={{ paddingHorizontal: 24, paddingTop: 16, gap: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <ArrowLeft size={22} color="#fff" />
          </Pressable>
          <Logo size={32} light />
        </View>
        <View style={{ alignItems: 'center', paddingVertical: 4 }}>
          <IdCard sample width={Math.min(Dimensions.get('window').width - 48, 340)} data={{ name: 'Lakshmi Devi', work: 'Tailor since 2009', area: 'Your neighbourhood', idNumber: 'AP 2026 0001', since: 'Dec 2026', live: true }} />
        </View>
        <View style={{ gap: 8, paddingBottom: 24 }}>
          <T v="display" color="#fff" style={{ fontSize: 30, lineHeight: 36 }}>Every kind of work, right around you</T>
          <T color="#D9CFC1" style={{ fontSize: 15 }}>Farmers, tailors, plumbers, tutors and more. Find people near you, or get your own work card.</T>
        </View>
      </SafeAreaView>
      <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
          <T v="title" style={{ marginBottom: 4 }}>Sign in or create an account</T>
          <AppleButton onPress={apple} disabled={busy} />
          <Button size="lg" title="Continue with phone" icon={<Phone size={18} color={colors.ink} />} onPress={() => router.push('/auth/phone')} />
          {GOOGLE_ON_IOS ? <Button size="lg" kind="secondary" title="Continue with Google" loading={busy} onPress={google} /> : null}
          <Button size="lg" kind="secondary" title="Continue with email" icon={<Mail size={18} color={colors.text} />} onPress={() => router.push('/auth/email')} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Button kind="ghost" size="sm" title="Can't access your phone?" onPress={() => router.push('/auth/recovery')} />
            <Button kind="ghost" size="sm" title="Browse first" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
          <T v="caption" align="center" style={{ marginTop: 8 }}>By continuing you agree to the Terms and Privacy Policy.</T>
        </ScrollView>
      </View>
    </View>
  );
}
