import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trash2, X } from 'lucide-react-native';
import type { CredentialDto } from '@help/types';
import { CredentialSchema, type CredentialInput } from '@help/validation';
import { CREDENTIAL_KINDS, CREDENTIAL_KIND_META } from '@help/domain';
import { Screen } from '@/components/Screen';
import { MonthField } from '@/components/credentials/MonthField';
import { Button, ErrorState, Input, ListSkeleton, Segmented, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import { pickImage, uploadImage } from '@/lib/upload';
import { CREDENTIALS_KEY } from '@/lib/hooks';

type Kind = CredentialDto['kind'];
interface Form { kind: Kind; title: string; issuer: string; issuedOn: string; expiresOn: string; credentialId: string; credentialUrl: string; description: string; mediaUrl: string }
const blank = (kind: Kind): Form => ({ kind, title: '', issuer: '', issuedOn: '', expiresOn: '', credentialId: '', credentialUrl: '', description: '', mediaUrl: '' });
const fromDto = (c: CredentialDto): Form => ({
  kind: c.kind, title: c.title, issuer: c.issuer ?? '', issuedOn: c.issuedOn ?? '', expiresOn: c.expiresOn ?? '',
  credentialId: c.credentialId ?? '', credentialUrl: c.credentialUrl ?? '', description: c.description ?? '', mediaUrl: c.mediaUrl ?? '',
});
const SHORT: Record<Kind, string> = { CERTIFICATE: 'Certificate', MEDAL: 'Medal / award', ACHIEVEMENT: 'Achievement' };

export default function EditCredential() {
  const { id, kind: kind0 } = useLocalSearchParams<{ id?: string; kind?: Kind }>();
  const editing = !!id;
  const router = useRouter();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: CREDENTIALS_KEY, queryFn: () => api.providers.credentials(), enabled: editing });
  const existing = editing ? list.data?.find((c) => c.id === id) : undefined;
  const [f, setF] = useState<Form>(() => blank(CREDENTIAL_KINDS.includes(kind0 as Kind) ? (kind0 as Kind) : 'CERTIFICATE'));
  const [hydrated, setHydrated] = useState(!editing);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => { if (existing && !hydrated) { setF(fromDto(existing)); setHydrated(true); } }, [existing, hydrated]);

  const set = (p: Partial<Form>) => setF((o) => ({ ...o, ...p }));
  const meta = CREDENTIAL_KIND_META[f.kind];
  const done = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: CREDENTIALS_KEY }), qc.invalidateQueries({ queryKey: ['my-provider'] }), qc.invalidateQueries({ queryKey: ['provider'] })]);
    router.back();
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!hydrated) throw new Error('This item has not loaded yet.');
      const body: CredentialInput = {
        kind: f.kind, title: f.title, issuer: f.issuer, issuedOn: f.issuedOn || undefined,
        expiresOn: f.kind === 'CERTIFICATE' ? f.expiresOn || undefined : undefined,
        credentialId: f.kind === 'CERTIFICATE' ? f.credentialId : undefined, credentialUrl: f.credentialUrl,
        description: f.description, mediaUrl: f.mediaUrl || undefined,
      };
      const parsed = CredentialSchema.safeParse(body);
      if (!parsed.success) {
        const errs: Partial<Record<keyof Form, string>> = {};
        for (const i of parsed.error.issues) errs[String(i.path[0]) as keyof Form] ??= i.message;
        setErrors(errs);
        throw new Error('VALIDATION');
      }
      setErrors({});
      return editing ? api.providers.updateCredential(id!, body) : api.providers.addCredential(body);
    },
    onSuccess: done,
    onError: (e) => { if ((e as Error).message !== 'VALIDATION') Alert.alert('Could not save', errorMessage(e)); },
  });

  const remove = useMutation({
    mutationFn: () => api.providers.deleteCredential(id!),
    onSuccess: done,
    onError: (e) => Alert.alert('Could not remove', errorMessage(e)),
  });
  const confirmRemove = () => Alert.alert(`Remove this ${meta.label.toLowerCase()}?`, 'It will no longer show on your profile.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => remove.mutate() },
  ]);

  const addProof = async () => {
    try {
      const [file] = await pickImage();
      if (!file) return;
      setUploading(true);
      set({ mediaUrl: await uploadImage(file, 'PORTFOLIO') });
    } catch (e) { Alert.alert('Upload', errorMessage(e)); } finally { setUploading(false); }
  };

  const title = editing ? `Edit ${meta.label.toLowerCase()}` : `Add ${meta.label.toLowerCase()}`;

  // Editing: never show a blank form that could be saved over the real item.
  if (editing && !hydrated) {
    return (
      <Screen title="Edit" contentStyle={{ padding: 16 }}>
        {list.data && !existing ? <ErrorState what="this item" error={new Error('It may have been removed.')} onRetry={() => list.refetch()} />
          : list.isError && !list.data ? <ErrorState what="this item" error={list.error} onRetry={() => list.refetch()} />
            : <ListSkeleton count={3} />}
      </Screen>
    );
  }

  return (
    <Screen
      title={title} keyboard contentStyle={{ padding: 16, gap: 16 }}
      footer={(
        <View style={{ padding: 16, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.white }}>
          <Button size="lg" title="Save" loading={save.isPending} disabled={uploading} onPress={() => save.mutate()} />
          {editing ? <Button kind="ghost" title={`Remove ${meta.label.toLowerCase()}`} icon={<Trash2 size={17} color={colors.danger} />} loading={remove.isPending} onPress={confirmRemove} /> : null}
        </View>
      )}
    >
      <Segmented compact options={CREDENTIAL_KINDS.map((k) => ({ key: k, label: SHORT[k] }))} value={f.kind} onChange={(k) => set({ kind: k })} />
      <Input label="Title *" value={f.title} onChangeText={(v) => set({ title: v })} placeholder={meta.titleHint} maxLength={120} error={errors.title} />
      <Input label={meta.issuerLabel} value={f.issuer} onChangeText={(v) => set({ issuer: v })} placeholder={f.kind === 'CERTIFICATE' ? 'e.g. NSDC, ITI, Electrical Licensing Board' : 'e.g. State Skill Development Corporation'} maxLength={120} error={errors.issuer} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <MonthField label={`${meta.dateLabel} date`} value={f.issuedOn} onChange={(v) => set({ issuedOn: v })} error={errors.issuedOn} />
        {f.kind === 'CERTIFICATE'
          ? <MonthField label="Expiry date" value={f.expiresOn} onChange={(v) => set({ expiresOn: v })} error={errors.expiresOn} allowFuture placeholder="No expiry" />
          : null}
      </View>
      {f.kind === 'CERTIFICATE' ? (
        <Input label="Credential ID" value={f.credentialId} onChangeText={(v) => set({ credentialId: v })} placeholder="Licence or certificate number" autoCapitalize="characters" maxLength={80} error={errors.credentialId} />
      ) : null}
      <Input label="Link to verify (optional)" value={f.credentialUrl} onChangeText={(v) => set({ credentialUrl: v.trim() })} placeholder="https://" autoCapitalize="none" keyboardType="url" maxLength={500} error={errors.credentialUrl}
        hint="A page where customers can check it, if the issuer has one." />
      <Input label="Description" value={f.description} onChangeText={(v) => set({ description: v })} placeholder={f.kind === 'ACHIEVEMENT' ? 'What you achieved and why it matters to customers' : 'Skills it covers, level, what it shows'} multiline maxLength={600} error={errors.description}
        hint={`${f.description.length}/600`} />

      <View style={{ gap: 8 }}>
        <T v="label" color={colors.textSubtle}>Photo of {f.kind === 'MEDAL' ? 'the medal or award' : f.kind === 'CERTIFICATE' ? 'the certificate' : 'proof'} (optional)</T>
        {f.mediaUrl ? (
          <View style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surfaceMuted }}>
            <Image source={{ uri: f.mediaUrl }} contentFit="contain" style={{ width: '100%', height: '100%' }} accessibilityLabel="Attached photo" />
            <Pressable onPress={() => set({ mediaUrl: '' })} accessibilityRole="button" accessibilityLabel="Remove photo"
              style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Button kind="secondary" title={uploading ? 'Uploading…' : 'Add photo'} loading={uploading} icon={<ImagePlus size={18} color={colors.navy} />} onPress={addProof} />
        )}
        <T v="caption">Hide personal details like your address or ID number before uploading.</T>
      </View>
    </Screen>
  );
}
