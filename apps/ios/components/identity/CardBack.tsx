import React from 'react';
import { View } from 'react-native';
import { Clock, Languages, ThumbsUp } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { Mark } from '../Logo';
import { T } from '../ui/Text';

export interface CardBackData {
  idNumber: string;
  /** Up to 3 "work · price" lines. */
  services: { title: string; price: string }[];
  /** Shown on the back instead of prices (owner 2026-12-18: no prices on profiles). */
  skills?: string[];
  hours?: string | null;
  languages?: string[];
  recommends?: number;
  site?: string;
}

/**
 * Back of the work card: plain, printable facts only (prices, hours, languages, recommendations).
 * Nothing that needs a screen to work, so it reads the same on a phone, in a photo and on paper.
 */
export function CardBack({ data, width = 340 }: { data: CardBackData; width?: number }) {
  const h = Math.round(width / 1.62);
  const small = width < 320;
  const fs = small ? 12 : 13;
  return (
    <View accessible accessibilityLabel={`Back of work card. ${(data.skills ?? []).join(', ')}. ${data.hours ?? ''}`}
      style={{ width, height: h, borderRadius: 22, backgroundColor: '#211C15', overflow: 'hidden', padding: 16, paddingTop: 14, justifyContent: 'space-between' }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: colors.marigold }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Mark size={18} />
        <T display weight={700} color="#fff" style={{ fontSize: 13 }}>help<T display weight={700} color={colors.marigold} style={{ fontSize: 13 }}>.</T></T>
        <View style={{ flex: 1 }} />
        <T display weight={600} color="#BDB3A4" style={{ fontSize: 11.5, letterSpacing: 1 }}>{data.idNumber}</T>
      </View>

      <View style={{ gap: small ? 3 : 5 }}>
        <T color="#8C8273" style={{ fontSize: 10.5 }}>Skills</T>
        {data.skills?.length ? (
          <T color="#F5EFE6" numberOfLines={small ? 2 : 3} style={{ fontSize: fs, lineHeight: fs * 1.45 }}>{data.skills.slice(0, 8).join(' · ')}</T>
        ) : <T color="#CFC6B8" style={{ fontSize: fs }}>Chat to ask about their work.</T>}
      </View>

      <View style={{ gap: 4 }}>
        {data.hours ? <Line icon={<Clock size={12} color="#BDB3A4" />} text={data.hours} fs={fs} /> : null}
        {data.languages?.length ? <Line icon={<Languages size={12} color="#BDB3A4" />} text={data.languages.join(' · ')} fs={fs} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
          {data.recommends ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <ThumbsUp size={12} color="#8FE0AE" />
              <T color="#8FE0AE" style={{ fontSize: 11.5 }}>{data.recommends} {data.recommends === 1 ? 'like' : 'likes'}</T>
            </View>
          ) : <View />}
          <T color="#8C8273" style={{ fontSize: 11 }}>{data.site ?? 'helpbharath.com'}</T>
        </View>
      </View>
    </View>
  );
}

function Line({ icon, text, fs }: { icon: React.ReactNode; text: string; fs: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon}
      <T color="#CFC6B8" numberOfLines={1} style={{ fontSize: fs - 0.5, flex: 1 }}>{text}</T>
    </View>
  );
}
