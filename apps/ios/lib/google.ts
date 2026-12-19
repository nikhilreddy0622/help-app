import Constants from 'expo-constants';

export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const GOOGLE_IOS_CLIENT_ID = (Constants.expoConfig?.extra as { googleIosClientId?: string } | undefined)?.googleIosClientId ?? '';
const NEEDS_BUILD = 'Google sign-in is not available in this build. Please continue with Apple or email.';

/** Returns an ID token, or throws a readable Error when Google sign-in is unavailable (Expo Go / not configured). */
export async function googleIdToken(): Promise<string> {
  let mod: typeof import('@react-native-google-signin/google-signin');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@react-native-google-signin/google-signin');
  } catch {
    throw new Error(NEEDS_BUILD);
  }
  if (!GOOGLE_WEB_CLIENT_ID || !GOOGLE_IOS_CLIENT_ID) throw new Error(NEEDS_BUILD);
  try {
    mod.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID, scopes: ['email', 'profile'] });
    const res = await mod.GoogleSignin.signIn();
    const token = (res as { data?: { idToken?: string | null } }).data?.idToken;
    if (!token) throw new Error('Google sign-in was cancelled.');
    return token;
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (/native module|TurboModule|not found/i.test(msg)) throw new Error(NEEDS_BUILD);
    throw e instanceof Error ? e : new Error('Google sign-in failed.');
  }
}
