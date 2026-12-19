/**
 * "Feel": gentle tap sounds and vibrations, app-wide (owner request 2026-12-17, inspired by Tensor).
 * Rules: never block or throw; quiet by design; one toggle (Profile → Sounds and vibration) turns both off.
 * Sounds are our own synthesized clips in assets/sounds (tap tick, page pop, success chime).
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { kv, setKv } from './api';

type Sound = 'tap' | 'nav' | 'success';
const SRC: Record<Sound, number> = {
  tap: require('../assets/sounds/tap.wav'),
  nav: require('../assets/sounds/nav.wav'),
  success: require('../assets/sounds/success.wav'),
};
const VOLUME: Record<Sound, number> = { tap: 0.35, nav: 0.45, success: 0.6 };

let enabled = true;
let players: Partial<Record<Sound, AudioPlayer>> = {};
let ready = false;

export async function initFeel() {
  enabled = (await kv('help.feel').catch(() => null)) !== 'off';
  if (Platform.OS === 'web' || ready) return;
  ready = true;
  // Mix with music; never duck other apps or play in silent mode.
  await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => undefined);
  for (const k of Object.keys(SRC) as Sound[]) {
    try {
      const p = createAudioPlayer(SRC[k]);
      p.volume = VOLUME[k];
      players[k] = p;
    } catch { /* sound is optional */ }
  }
}

export const feelEnabled = () => enabled;
export async function setFeelEnabled(on: boolean) {
  enabled = on;
  await setKv('help.feel', on ? 'on' : 'off');
  if (on) feel.success();
}

function play(s: Sound) {
  const p = players[s];
  if (!enabled || !p) return;
  try {
    p.seekTo(0).catch(() => undefined);
    p.play();
  } catch { /* ignore */ }
}
const hap = (f: () => Promise<unknown>) => { if (enabled && Platform.OS !== 'web') void f().catch(() => undefined); };

export const feel = {
  /** Choosing something: chips, toggles, options. */
  select: () => { hap(() => Haptics.selectionAsync()); play('tap'); },
  /** Buttons and cards. */
  tap: () => { hap(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)); play('tap'); },
  /** Tab or page change. */
  nav: () => { hap(() => Haptics.selectionAsync()); play('nav'); },
  /** Something worked: saved, listed, paid. */
  success: () => { hap(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)); play('success'); },
  /** Something needs attention: validation failed. No sound. */
  warn: () => hap(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
