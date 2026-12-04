import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react-native';
import type { CredentialDto } from '@help/types';
import { CREDENTIAL_KINDS, CREDENTIAL_KIND_META, CREDENTIAL_LIMIT, sortCredentials } from '@help/domain';
import { QueryBoundary, Screen } from '@/components/Screen';
import { CredentialCard, KindIcon } from '@/components/credentials/CredentialCard';
import { Gallery } from '@/components/Gallery';
import { Button, Card, ListSkeleton, Press, T } from '@/components/ui';
import { api } from '@/lib/api';
import { CREDENTIALS_KEY } from '@/lib/hooks';
import { colors, shadowSm } from '@/lib/theme';

const BLURB: Record<CredentialDto['kind'], string> = {
  CERTIFICATE: 'Licences, trade certificates, courses and training',
  MEDAL: 'Medals, awards and recognitions you have received',
  ACHIEVEMENT: 'Milestones customers should know about',
};

/** Manage certificates, medals/awards and achievements (all optional). */
export default function CredentialsScreen() {
  const router = useRouter();
  const q = useQuery({ queryKey: CREDENTIALS_KEY, queryFn: () => api.providers.credentials() });
  const [proof, setProof] = useState<string | null>(null);
  const add = (kind: CredentialDto['kind']) => router.push({ pathname: '/credentials/edit', params: { kind } });

  return (
    <Screen title="Certificates and awards" contentStyle={{ padding: 16, gap: 18 }} onRefresh={() => q.refetch()}>
      <T color={colors.textMuted}>Optional. Show customers your certificates, medals and achievements, like a professional resume. They appear on your public profile.</T>
      <QueryBoundary q={q} what="your certificates" skeleton={<ListSkeleton count={3} />}>
        {(rows) => {
          const list = sortCredentials(rows);
          const full = rows.length >= CREDENTIAL_LIMIT;
          return (
            <>
              {CREDENTIAL_KINDS.map((kind) => {
                const items = list.filter((c) => c.kind === kind);
                const meta = CREDENTIAL_KIND_META[kind];
                return (
                  <View key={kind} style={[{ backgroundColor: colors.white, borderRadius: 20, padding: 16, gap: 14 }, shadowSm]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="heading">{meta.plural}</T>
                        <T v="caption">{BLURB[kind]}</T>
                      </View>
                      <Press onPress={() => add(kind)} disabled={full} accessibilityRole="button" accessibilityLabel={`Add ${meta.label.toLowerCase()}`}
                        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tealTint, alignItems: 'center', justifyContent: 'center', opacity: full ? 0.4 : 1 }}>
                        <Plus size={20} color={colors.brand} strokeWidth={2.5} />
                      </Press>
                    </View>
                    {items.length ? items.map((c, i) => (
                      <View key={c.id} style={{ gap: 14 }}>
                        {i > 0 ? <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 60 }} /> : null}
                        <CredentialCard c={c} onEdit={() => router.push({ pathname: '/credentials/edit', params: { id: c.id } })} onOpenProof={c.mediaUrl ? () => setProof(c.mediaUrl) : undefined} />
                      </View>
                    )) : (
                      <Press onPress={() => add(kind)} disabled={full} accessibilityRole="button" accessibilityLabel={`Add your first ${meta.label.toLowerCase()}`}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: 14, padding: 12 }}>
                        <KindIcon kind={kind} size={40} />
                        <T v="label" weight={700} color={colors.brand}>Add {meta.label.toLowerCase()}</T>
                      </Press>
                    )}
                  </View>
                );
              })}
              {full ? <Card flat><T v="caption">You have reached the limit of {CREDENTIAL_LIMIT}. Remove one to add another.</T></Card> : null}
              {rows.length ? <Button kind="secondary" title="Preview on my profile" onPress={() => api.providers.mine().then((p) => p && router.push(`/provider/${p.slug}`)).catch(() => undefined)} /> : null}
            </>
          );
        }}
      </QueryBoundary>
      <Gallery urls={proof ? [proof] : []} index={proof ? 0 : null} onClose={() => setProof(null)} />
    </Screen>
  );
}
