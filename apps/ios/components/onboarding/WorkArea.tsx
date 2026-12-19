import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { X } from 'lucide-react-native';
import { INDIAN_STATES, stateName } from '@help/domain';
import { colors } from '@/lib/theme';
import { Chip, Input, T } from '../ui';

export type WorkScope = 'LOCAL' | 'STATE' | 'COUNTRY';

const SCOPES: { key: WorkScope; label: string; hint: string }[] = [
  { key: 'LOCAL', label: 'Around my area', hint: 'People near your address find you' },
  { key: 'STATE', label: 'Across states', hint: 'People anywhere in the states you pick find you' },
  { key: 'COUNTRY', label: 'All of India', hint: 'People anywhere in India find you' },
];

/**
 * Where a person offers their work (owner 2026-12-18). A travel agent or consultant can reach a whole state or
 * all of India; a local electrician stays "Around my area". Country is India for now.
 */
export function WorkArea({ scope, states, onScope, onStates, error }: {
  scope: WorkScope; states: string[]; onScope: (s: WorkScope) => void; onStates: (s: string[]) => void; error?: string;
}) {
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    return INDIAN_STATES.filter((s) => !states.includes(s.code) && (!t || s.name.toLowerCase().includes(t) || s.code.toLowerCase() === t));
  }, [q, states]);
  const hint = SCOPES.find((s) => s.key === scope)?.hint;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SCOPES.map((s) => <Chip key={s.key} label={s.label} selected={scope === s.key} onPress={() => onScope(s.key)} />)}
      </View>
      {hint ? <T v="caption" color={colors.textSubtle}>{hint}</T> : null}

      {scope === 'STATE' ? (
        <View style={{ gap: 10 }}>
          {states.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {states.map((c) => <Chip key={c} selected label={stateName(c)} icon={<X size={12} color="#fff" />} onPress={() => onStates(states.filter((x) => x !== c))} />)}
            </View>
          ) : null}
          <Input label="Add a state" value={q} onChangeText={setQ} placeholder="Search" autoCorrect={false} error={error} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(q.trim() ? matches : matches.slice(0, 12)).map((s) => (
              <Chip key={s.code} label={s.name} onPress={() => { onStates([...states, s.code]); setQ(''); }} />
            ))}
          </View>
          {!q.trim() && matches.length > 12 ? <T v="caption" color={colors.textSubtle}>Type to find other states</T> : null}
        </View>
      ) : null}

      <T v="caption" color={colors.textSubtle}>Country: India</T>
    </View>
  );
}
