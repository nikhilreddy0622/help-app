import React from 'react';
import { View } from 'react-native';
import { colors } from '@/lib/theme';
import { Button } from './Button';
import { T } from './Text';

export interface EmptyStep { icon: React.ReactNode; title: string; body?: string }

/**
 * A screen with nothing in it yet. Says what will appear here, and (with `steps`) how to get there,
 * so the page never feels unfinished. One clear action at most.
 */
export function EmptyState({ icon, title, body, actionLabel, onAction, steps, stepsTitle }: {
  icon?: React.ReactNode; title: string; body?: string; actionLabel?: string; onAction?: () => void; steps?: EmptyStep[]; stepsTitle?: string;
}) {
  return (
    <View style={{ paddingVertical: steps ? 24 : 48, paddingHorizontal: steps ? 0 : 24, gap: 20 }}>
      <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: 16 }}>
        {icon ? (
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>{icon}</View>
        ) : null}
        <T display weight={700} align="center" style={{ fontSize: 19, lineHeight: 25 }}>{title}</T>
        {body ? <T color={colors.textSubtle} align="center" style={{ fontSize: 15, lineHeight: 22, maxWidth: 340 }}>{body}</T> : null}
        {actionLabel && onAction ? <View style={{ marginTop: 12 }}><Button title={actionLabel} onPress={onAction} /></View> : null}
      </View>
      {steps?.length ? (
        <View style={{ backgroundColor: colors.white, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 14 }}>
          {stepsTitle ? <T weight={600} color={colors.textSubtle} style={{ fontSize: 13 }}>{stepsTitle}</T> : null}
          {steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>{s.icon}</View>
              <View style={{ flex: 1, gap: 2, paddingTop: s.body ? 0 : 8 }}>
                <T weight={600} style={{ fontSize: 15 }}>{s.title}</T>
                {s.body ? <T v="caption" color={colors.textSubtle}>{s.body}</T> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
