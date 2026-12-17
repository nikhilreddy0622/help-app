import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, cancelAnimation } from 'react-native-reanimated';
import {
  RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import { Mic, Pause, Play, RotateCcw, Square, Trash2 } from 'lucide-react-native';
import { api, errorMessage } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Button, Press, T } from '../ui';
import { toast } from '../Toast';
import { confirmDialog } from '../Dialog';

export const VOICE_MAX_S = 15;
const BARS = [0.35, 0.6, 0.9, 0.55, 0.75, 1, 0.65, 0.4, 0.8, 0.5, 0.95, 0.6, 0.35, 0.7, 0.5, 0.85, 0.45, 0.6];

/** Little sound bars; they move while audio plays or records. */
function Wave({ active, color, progress = 0 }: { active: boolean; color: string; progress?: number }) {
  const t = useSharedValue(1);
  useEffect(() => {
    if (active) t.value = withRepeat(withSequence(withTiming(0.55, { duration: 260 }), withTiming(1, { duration: 260 })), -1, true);
    else { cancelAnimation(t); t.value = withTiming(1, { duration: 120 }); }
  }, [active, t]);
  return (
    <View style={{ flex: 1, height: 28, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      {BARS.map((h, i) => <Bar key={i} h={h} i={i} t={t} color={i / BARS.length < progress ? color : `${color}55`} />)}
    </View>
  );
}
function Bar({ h, i, t, color }: { h: number; i: number; t: ReturnType<typeof useSharedValue<number>>; color: string }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: i % 2 ? t.value : 1.55 - t.value }] }));
  return <Animated.View style={[{ flex: 1, height: 28 * h, borderRadius: 2, backgroundColor: color }, style]} />;
}

/** "Hear Ravi": play the voice intro on a public page or card. */
export function VoicePlayer({ url, name, dark }: { url: string; name: string; dark?: boolean }) {
  const player = useAudioPlayer(url);
  const st = useAudioPlayerStatus(player);
  const progress = st.duration ? st.currentTime / st.duration : 0;
  useEffect(() => { if (st.didJustFinish) { player.seekTo(0); player.pause(); } }, [st.didJustFinish, player]);
  const toggle = () => {
    feel.tap();
    if (st.playing) player.pause();
    else { void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); player.play(); }
  };
  const fg = dark ? '#fff' : colors.ink;
  return (
    <Press onPress={toggle} accessibilityRole="button" accessibilityLabel={st.playing ? 'Pause voice intro' : `Hear ${name}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: dark ? 'rgba(255,255,255,0.08)' : colors.white, borderRadius: 20, padding: 12, paddingRight: 16, borderWidth: dark ? 0 : 1, borderColor: colors.border }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.marigold, alignItems: 'center', justifyContent: 'center' }}>
        {st.playing ? <Pause size={20} color={colors.ink} fill={colors.ink} /> : <Play size={20} color={colors.ink} fill={colors.ink} style={{ marginLeft: 2 }} />}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <T weight={600} color={fg} style={{ fontSize: 15 }}>Hear {name}</T>
        <Wave active={st.playing} color={dark ? '#FFC56B' : colors.brand} progress={st.playing || progress ? progress : 1} />
      </View>
      <T color={dark ? '#BDB3A4' : colors.textSubtle} style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>{Math.round(st.duration || 0) || ''}{st.duration ? 's' : ''}</T>
    </Press>
  );
}

/**
 * Record a 15-second voice intro (for people who'd rather speak than type). Record → listen → save, or record again.
 * Saved straight to the profile; can be removed any time.
 */
export function VoiceRecorder({ current, firstName, onSaved }: { current: string | null; firstName: string; onSaved: (url: string | null) => void }) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rs = useAudioRecorderState(rec, 200);
  const [take, setTake] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stopping = useRef(false);
  const secs = Math.floor((rs.durationMillis ?? 0) / 1000);

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    try { await rec.stop(); feel.success(); setTake(rec.uri ?? null); } finally { stopping.current = false; }
  };
  useEffect(() => { if (rs.isRecording && secs >= VOICE_MAX_S) void stop(); });

  const start = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) { toast.error('Microphone is off', 'Allow the microphone for help in your phone settings to record.'); return; }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    setTake(null);
    await rec.prepareToRecordAsync();
    feel.nav();
    rec.record();
  };

  const save = async () => {
    if (!take) return;
    setBusy(true);
    try {
      const mime = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
      const url = await uploadImage({ uri: take, mime }, 'AUDIO');
      await api.providers.setVoice(url);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      setTake(null);
      onSaved(url);
      toast.success('Voice intro saved', 'People can now hear you on your page.');
    } catch (e) { toast.error("Couldn't save your voice", errorMessage(e)); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!(await confirmDialog({ title: 'Remove your voice intro?', body: 'You can record a new one any time.', confirm: 'Remove', danger: true }))) return;
    try { await api.providers.setVoice(null); onSaved(null); toast.success('Voice intro removed'); } catch (e) { toast.error("Couldn't remove it", errorMessage(e)); }
  };

  if (rs.isRecording) {
    return (
      <View style={{ backgroundColor: colors.ink, borderRadius: 20, padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF6B4A' }} />
          <T weight={600} color="#fff" style={{ fontSize: 15, flex: 1 }}>Recording… say your name, your work and your area</T>
          <T display weight={700} color="#FFC56B" style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>{VOICE_MAX_S - secs}s</T>
        </View>
        <Wave active color="#FFC56B" progress={secs / VOICE_MAX_S} />
        <Button title="Stop" icon={<Square size={16} color={colors.ink} fill={colors.ink} />} kind="secondary" onPress={() => void stop()} />
      </View>
    );
  }
  if (take) {
    return (
      <View style={{ gap: 10 }}>
        <VoicePlayer url={take} name="your recording" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" title="Record again" icon={<RotateCcw size={16} color={colors.text} />} style={{ flex: 1 }} onPress={() => void start()} />
          <Button title="Save" loading={busy} style={{ flex: 1 }} onPress={() => void save()} />
        </View>
      </View>
    );
  }
  if (current) {
    return (
      <View style={{ gap: 10 }}>
        <VoicePlayer url={current} name={firstName} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="secondary" title="Record new" icon={<Mic size={16} color={colors.text} />} style={{ flex: 1 }} onPress={() => void start()} />
          <Button kind="secondary" title="Remove" icon={<Trash2 size={16} color={colors.text} />} style={{ flex: 1 }} onPress={() => void remove()} />
        </View>
      </View>
    );
  }
  return (
    <Press onPress={() => void start()} feedback="tap" accessibilityRole="button" accessibilityLabel="Record a voice intro"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: 20, padding: 14, borderWidth: 1.5, borderColor: colors.border, borderStyle: 'dashed' }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.marigoldTint, alignItems: 'center', justifyContent: 'center' }}>
        <Mic size={22} color={colors.brand} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600} style={{ fontSize: 16 }}>Record a voice intro</T>
        <T v="caption" color={colors.textSubtle}>15 seconds in your own language. No typing needed.</T>
      </View>
    </Press>
  );
}
