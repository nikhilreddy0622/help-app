import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { monthLabel } from '@help/domain';
import { colors, radius } from '@/lib/theme';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { T } from '../ui/Text';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Month + year picker. Value is 'YYYY-MM' or '' (not set). */
export function MonthField({ label, value, onChange, error, placeholder = 'Select month', allowFuture = false, hint }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; allowFuture?: boolean; hint?: string;
}) {
  const now = new Date();
  const nowY = now.getFullYear();
  const nowM = now.getMonth() + 1;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => Number(value.slice(0, 4)) || nowY);
  const maxYear = allowFuture ? nowY + 15 : nowY;
  const pick = (m: number) => { onChange(`${year}-${String(m).padStart(2, '0')}`); setOpen(false); };
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T v="label" color={colors.textSubtle}>{label}</T>
      <Pressable onPress={() => { setYear(Number(value.slice(0, 4)) || nowY); setOpen(true); }} accessibilityRole="button" accessibilityLabel={`${label}, ${value ? monthLabel(value) : 'not set'}`}
        style={{ minHeight: 50, borderRadius: radius.md, backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: error ? colors.danger : 'transparent', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <CalendarDays size={18} color={colors.textMuted} />
        <T color={value ? colors.text : colors.textMuted} style={{ flex: 1 }}>{value ? monthLabel(value) : placeholder}</T>
      </Pressable>
      {error ? <T v="caption" color={colors.danger}>{error}</T> : hint ? <T v="caption">{hint}</T> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}
        footer={value ? <Button kind="ghost" title="Clear date" onPress={() => { onChange(''); setOpen(false); }} /> : undefined}>
        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => setYear((y) => y - 1)} disabled={year <= 1960} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous year" style={{ padding: 8 }}>
              <ChevronLeft size={22} color={colors.text} />
            </Pressable>
            <T v="title" style={{ fontSize: 20 }}>{year}</T>
            <Pressable onPress={() => setYear((y) => Math.min(maxYear, y + 1))} disabled={year >= maxYear} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next year" style={{ padding: 8, opacity: year >= maxYear ? 0.3 : 1 }}>
              <ChevronRight size={22} color={colors.text} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MONTHS.map((m, i) => {
              const mm = i + 1;
              const future = !allowFuture && (year > nowY || (year === nowY && mm > nowM));
              const on = value === `${year}-${String(mm).padStart(2, '0')}`;
              return (
                <Pressable key={m} onPress={() => pick(mm)} disabled={future} accessibilityRole="button" accessibilityState={{ selected: on, disabled: future }} accessibilityLabel={`${m} ${year}`}
                  style={{ width: '23%', height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.brand : colors.surfaceMuted, opacity: future ? 0.35 : 1 }}>
                  <T weight={700} color={on ? '#fff' : colors.text}>{m}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Sheet>
    </View>
  );
}
