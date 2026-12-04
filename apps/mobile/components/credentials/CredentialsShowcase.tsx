import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { CredentialDto } from '@help/types';
import { CREDENTIAL_KINDS, CREDENTIAL_KIND_META, sortCredentials } from '@help/domain';
import { colors, shadowSm } from '@/lib/theme';
import { Gallery } from '../Gallery';
import { T } from '../ui/Text';
import { CredentialCard } from './CredentialCard';

const PREVIEW = 3;

/** Public profile section: certificates, medals/awards, achievements. Hidden when the professional added none. */
export function CredentialsShowcase({ list }: { list: CredentialDto[] }) {
  const [all, setAll] = useState(false);
  const [proof, setProof] = useState<string | null>(null);
  if (!list.length) return null;
  const sorted = sortCredentials(list);
  const shown = all ? sorted : sorted.slice(0, PREVIEW);
  const counts = CREDENTIAL_KINDS.map((k) => [k, list.filter((c) => c.kind === k).length] as const).filter(([, n]) => n > 0);
  const summary = counts.map(([k, n]) => `${n} ${n === 1 ? CREDENTIAL_KIND_META[k].label.toLowerCase() : CREDENTIAL_KIND_META[k].plural.toLowerCase()}`).join(' · ');
  return (
    <View style={[{ backgroundColor: colors.white, borderRadius: 20, padding: 16, gap: 14 }, shadowSm]}>
      <View style={{ gap: 2 }}>
        <T v="heading">Certificates and awards</T>
        <T v="caption">{summary} · added by the professional</T>
      </View>
      {shown.map((c, i) => (
        <View key={c.id} style={{ gap: 14 }}>
          {i > 0 ? <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 60 }} /> : null}
          <CredentialCard c={c} compact={!all} onOpenProof={c.mediaUrl ? () => setProof(c.mediaUrl) : undefined} />
        </View>
      ))}
      {sorted.length > PREVIEW || !all ? (
        <Pressable onPress={() => setAll((v) => !v)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <T v="label" weight={700} color={colors.brand}>{all ? 'Show less' : sorted.length > PREVIEW ? `Show all ${sorted.length} ›` : 'Show details ›'}</T>
        </Pressable>
      ) : null}
      <Gallery urls={proof ? [proof] : []} index={proof ? 0 : null} onClose={() => setProof(null)} />
    </View>
  );
}
