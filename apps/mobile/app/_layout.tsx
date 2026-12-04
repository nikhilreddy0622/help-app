import '@/lib/silenceDevWarnings';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { colors } from '@/lib/theme';
import { SessionProvider, useSession } from '@/lib/session';
import { LocationProvider } from '@/lib/location';
import { RealtimeProvider } from '@/lib/realtime';
import { configureNotifications } from '@/lib/push';
import { CompareProvider } from '@/lib/compare';
import { BrandLoader } from '@/components/Logo';
import { AppErrorBoundary } from '@/components/ErrorBoundary';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { persistOptions, queryClient, startConnectivity } from '@/lib/query';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();
startConnectivity();

function Gate() {
  const { ready } = useSession();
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
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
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
              </CompareProvider>
            </LocationProvider>
          </SessionProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
    </AppErrorBoundary>
  );
}
