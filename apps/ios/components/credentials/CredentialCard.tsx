import React from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { BadgeCheck, ExternalLink, Medal, Pencil, Trophy } from 'lucide-react-native';
import type { CredentialDto } from '@help/types';
import { CREDENTIAL_KIND_META, credentialDateLine, isCredentialExpired } from '@help/domain';
import { colors } from '@/lib/theme';
import { Pill } from '../ui/StatusPill';
import { T } from '../ui/Text';

type Kind = CredentialDto['kind'];
export const KIND_STYLE: Record<Kind, { Icon: typeof Medal; bg: string; fg: string }> = {
  CERTIFICATE: { Icon: BadgeCheck, bg: '#E3F4EF', fg: '#0B6E61' },
  MEDAL: { Icon: Medal, bg: '#FFF1D6', fg: '#9A5B00' },
  ACHIEVEMENT: { Icon: Trophy, bg: '#EAE8FF', fg: '#4B3FB5' },
};

export function KindIcon({ kind, size = 48 }: { kind: Kind; size?: number }) {
  const s = KIND_STYLE[kind];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center' }}>
      <s.Icon size={size * 0.5} color={s.fg} />
    </View>
  );
}

/** One certificate / medal / achievement, LinkedIn-style row. */
export function CredentialCard({ c, onEdit, onOpenProof, compact }: { c: CredentialDto; onEdit?: () => void; onOpenProof?: () => void; compact?: boolean }) {
  const router = useRouter();
  const dateLine = credentialDateLine(c);
  const expired = isCredentialExpired(c.expiresOn);
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }} accessible={!onEdit && !c.credentialUrl && !c.mediaUrl}
      accessibilityLabel={`${CREDENTIAL_KIND_META[c.kind].label}: ${c.title}${c.issuer ? `, ${c.issuer}` : ''}${dateLine ? `, ${dateLine}` : ''}`}>
      <KindIcon kind={c.kind} size={compact ? 40 : 48} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <T weight={700} style={{ flex: 1 }} numberOfLines={compact ? 2 : undefined}>{c.title}</T>
          {onEdit ? (
            <Pressable onPress={onEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Edit ${c.title}`} style={{ padding: 2 }}>
              <Pencil size={17} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        {c.issuer ? <T v="caption" color={colors.text} numberOfLines={compact ? 1 : undefined}>{c.issuer}</T> : null}
        {dateLine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <T v="caption">{dateLine}</T>
            {expired ? <Pill label="Expired" bg={colors.surfaceMuted} fg="#334155" /> : null}
          </View>
        ) : null}
        {!compact && c.credentialId ? <T v="caption">Credential ID {c.credentialId}</T> : null}
        {!compact && c.description ? <T v="caption" color={colors.textSubtle} style={{ marginTop: 2 }}>{c.description}</T> : null}
        {!compact && (c.mediaUrl || c.credentialUrl) ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {c.mediaUrl ? (
              <Pressable onPress={onOpenProof} disabled={!onOpenProof} accessibilityRole="imagebutton" accessibilityLabel={`View ${c.title}`}
                style={{ width: 72, height: 54, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceMuted }}>
                <Image source={{ uri: c.mediaUrl }} contentFit="cover" cachePolicy="memory-disk" style={{ width: '100%', height: '100%' }} />
              </Pressable>
            ) : null}
            {c.credentialUrl ? (
              <Pressable onPress={() => router.push({ pathname: '/link', params: { url: c.credentialUrl!, title: c.title } })} accessibilityRole="link" accessibilityLabel={`Show credential for ${c.title}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <T v="label" weight={700} color={colors.text}>Show credential</T>
                <ExternalLink size={14} color={colors.text} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
