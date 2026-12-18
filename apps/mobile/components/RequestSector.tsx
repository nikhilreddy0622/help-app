import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { PlusCircle } from 'lucide-react-native';
import { SectorRequestSchema } from '@help/validation';
import { api, errorMessage } from '@/lib/api';
import { feel } from '@/lib/feel';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';
import { Button, Input, Press, Sheet, T } from './ui';

/** "Can't find your work?" (owner 2026-12-18): sends a request to the admin team to add the sector. */
export function RequestSector({ initial = '', compact = false }: { initial?: string; compact?: boolean }) {
  const { requireAuth } = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initial);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const send = useMutation({
    mutationFn: () => api.categories.request({ name: name.trim(), note: note.trim() || undefined }),
    onSuccess: () => { feel.success(); setSent(true); },
    onError: (e) => setErr(errorMessage(e)),
  });
  const start = () => { if (!requireAuth()) return; setName(initial); setNote(''); setErr(undefined); setSent(false); setOpen(true); };
  const submit = () => {
    const r = SectorRequestSchema.safeParse({ name, note: note || undefined });
    if (!r.success) { setErr(r.error.issues[0]?.message); return; }
    setErr(undefined); send.mutate();
  };

  return (
    <>
      <Press onPress={start} feedback="tap" accessibilityRole="button" accessibilityLabel="Ask us to add your work"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: compact ? 12 : 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}>
        <PlusCircle size={20} color={colors.text} />
        <View style={{ flex: 1 }}>
          <T weight={600}>Can't find your work?</T>
          <T v="caption">Ask us to add it</T>
        </View>
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={sent ? 'Request sent' : 'Ask us to add your work'}
        footer={sent ? <Button title="Done" onPress={() => setOpen(false)} /> : <Button title="Send request" loading={send.isPending} onPress={submit} />}>
        {sent ? (
          <T color={colors.textSubtle}>Thank you. Our team will look at "{name.trim()}" and add it if it fits. Till then you can pick the closest work or choose Others.</T>
        ) : (
          <View style={{ gap: 14 }}>
            <Input label="Name of the work" value={name} onChangeText={(t) => { setName(t); setErr(undefined); }} placeholder="e.g. Drone pilot" maxLength={80} error={err} autoFocus />
            <Input label="Anything else? (optional)" value={note} onChangeText={setNote} placeholder="What this work is, where it is common" maxLength={300} multiline />
          </View>
        )}
      </Sheet>
    </>
  );
}
