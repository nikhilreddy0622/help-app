import { Platform } from 'react-native';
import Constants from 'expo-constants';

/** Google sign-in is only offered when the build has the iOS URL scheme (see app.config.js). */
export const GOOGLE_ON_IOS = !!(Constants.expoConfig?.extra as { googleIos?: boolean } | undefined)?.googleIos;

export interface AppleResult { identityToken: string; authorizationCode?: string; name?: string }

/** Returns null when the user cancels; throws a readable Error otherwise. */
export async function appleSignIn(): Promise<AppleResult | null> {
  if (Platform.OS !== 'ios') throw new Error('Sign in with Apple is available on iPhone.');
  const Apple = await import('expo-apple-authentication');
  if (!(await Apple.isAvailableAsync())) throw new Error('Sign in with Apple is not available on this device.');
  try {
    const c = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL] });
    if (!c.identityToken) throw new Error('Apple did not return a sign-in token. Please try again.');
    const name = [c.fullName?.givenName, c.fullName?.familyName].filter(Boolean).join(' ').trim();
    return { identityToken: c.identityToken, authorizationCode: c.authorizationCode ?? undefined, name: name || undefined };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw e instanceof Error ? e : new Error('Sign in with Apple failed.');
  }
}
