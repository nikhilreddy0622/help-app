import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, IdCard } from 'lucide-react-native';
import { formatHelpId, parseHelpId } from '@help/domain';
import { ApiError, api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { T } from './ui/Text';
import { toast } from './Toast';

/** Open a person by help ID. Returns true when the text was a help ID (found or not), so callers can stop there. */
export function useOpenHelpId() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const open = useCallback((text: string, how: 'push' | 'replace' = 'push'): boolean => {
    const id = parseHelpId(text);
    if (!id) return false;
    setBusy(true);
    api.providers.byHelpId(id)
      .then((r) => { feel.nav(); (how === 'replace' ? router.replace : router.push)(`/provider/${r.slug}`); })
      .catch((e) => {
        const missing = e instanceof ApiError && e.status === 404;
        toast.error(missing ? 'No one has that help ID' : "Couldn't look that up", missing ? 'Check the number on the card and try again.' : errorMessage(e));
      })
      .finally(() => setBusy(false));
    return true;
  }, [router]);
  return { open, busy };
}

/**
 * Shown under any people search box when what's typed is a help ID ("HLP 8182 2176", "8182 2176", "81822176"):
 * one tap opens that person. Renders nothing otherwise.
 */
export function HelpIdHit({ text, how = 'push', style }: { text: string; how?: 'push' | 'replace'; style?: object }) {
  const { open, busy } = useOpenHelpId();
  const id = parseHelpId(text);
  if (!id) return null;
  return (
    <Pressable onPress={() => open(text, how)} accessibilityRole="button" accessibilityLabel={`Open help ID ${id.slice(0, 4)} ${id.slice(4)}`}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 16, borderRadius: 18, backgroundColor: pressed ? colors.surfaceMuted : colors.white, borderWidth: 1, borderColor: colors.border }, style]}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <IdCard size={20} color="#fff" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600} style={{ fontSize: 15 }}>Open help ID {id.slice(0, 4)} {id.slice(4)}</T>
        <T v="caption" color={colors.textSubtle}>help ID · go straight to this person’s page</T>
      </View>
      {busy ? <ActivityIndicator color={colors.ink} /> : <ChevronRight size={18} color={colors.textMuted} />}
    </Pressable>
  );
}
