import '@/lib/silenceDevWarnings';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold, useFonts } from '@expo-google-fonts/figtree';
import { Sora_400Regular, Sora_500Medium, Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { initFeel } from '@/lib/feel';
import { colors } from '@/lib/theme';
import { SessionProvider, useSession } from '@/lib/session';
import { LocationProvider } from '@/lib/location';
import { RealtimeProvider } from '@/lib/realtime';
import { configureNotifications } from '@/lib/push';
import { CompareProvider } from '@/lib/compare';
import { BrandLoader } from '@/components/Logo';
import { AppErrorBoundary } from '@/components/ErrorBoundary';
import { ToastHost } from '@/components/Toast';
import { DialogHost } from '@/components/Dialog';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { persistOptions, queryClient, startConnectivity } from '@/lib/query';
import { useOtaUpdates } from '@/lib/updates';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();
startConnectivity();
void initFeel();

function Gate() {
  const { ready } = useSession();
  useOtaUpdates();
  // Hold the splash until the saved session AND saved data are restored: no white flash, no empty first paint.
  const restoring = useIsRestoring();
  const done = ready && !restoring;
  useEffect(() => { if (done) SplashScreen.hideAsync().catch(() => undefined); }, [done]);
  if (!done) return <BrandLoader />;
  return (
    <RealtimeProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <ConnectionBanner />
    </RealtimeProvider>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold, Sora_400Regular, Sora_500Medium, Sora_600SemiBold, Sora_700Bold });
  // If a font fails to load, carry on with the system font rather than a blank screen.
  if (!loaded && !fontError) return null;
  return (
    <AppErrorBoundary>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <SessionProvider>
            <LocationProvider>
              <CompareProvider>
                <StatusBar style="dark" />
                <Gate />
                <ToastHost />
                <DialogHost />
              </CompareProvider>
            </LocationProvider>
          </SessionProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </AppErrorBoundary>
  );
}
