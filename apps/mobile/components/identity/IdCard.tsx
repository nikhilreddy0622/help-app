import React from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { MapPin, ThumbsUp, UserRound } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { Mark } from '../Logo';
import { T } from '../ui/Text';
import { QrCode } from './QrCode';

export interface IdCardData {
  name: string;
  work: string;
  area?: string | null;
  photo?: string | null;
  idNumber: string;
  since?: string | null;
  live?: boolean;
  /** Public page link: drawn as a QR code on the card. */
  link?: string | null;
  /** Neighbour recommendations. */
  recommends?: number;
  /** Has a voice intro: the QR invites people to scan and hear them. */
  hasVoice?: boolean;
  /** Live status shown on the card when listed: Free now / Busy / Away. */
  presence?: 'AVAILABLE' | 'BUSY' | 'AWAY' | null;
}

const PILL = {
  AVAILABLE: { bg: 'rgba(34,165,90,0.18)', dot: '#22A55A', fg: '#8FE0AE', label: 'Free now' },
  BUSY: { bg: 'rgba(255,154,31,0.18)', dot: '#FF9A1F', fg: '#FFC56B', label: 'Busy' },
  AWAY: { bg: 'rgba(255,255,255,0.08)', dot: '#8C8273', fg: '#BDB3A4', label: 'Away' },
  LISTED: { bg: 'rgba(34,165,90,0.18)', dot: '#22A55A', fg: '#8FE0AE', label: 'Listed' },
  OFF: { bg: 'rgba(255,255,255,0.08)', dot: '#8C8273', fg: '#BDB3A4', label: 'Not live yet' },
};

/** The marigold toran (door garland) along the top edge: the card's signature. */
function Toran({ width }: { width: number }) {
  const n = Math.max(8, Math.floor(width / 22));
  const step = width / n;
  return (
    <Svg width={width} height={26} style={{ position: 'absolute', top: 4, left: 0 }} pointerEvents="none">
      <Path d={`M0 3 Q ${width / 2} 12 ${width} 3`} stroke="#FFB54D" strokeOpacity={0.5} strokeWidth={1.2} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const x = step * (i + 0.5);
        const t = x / width;
        const y = 3 + 9 * 4 * t * (1 - t);
        const big = i % 2 === 0;
        return (
          <React.Fragment key={i}>
            <Circle cx={x} cy={y + (big ? 4 : 3)} r={big ? 4.6 : 3.4} fill={big ? colors.marigold : '#FFC56B'} />
            {big ? <Circle cx={x} cy={y + 4} r={1.6} fill={colors.marigoldDeep} /> : null}
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

/**
 * The work card: every registered person's identity card. Ink card, marigold toran, photo, name, work, area, ID number.
 * Shows only public facts (never phone, Aadhaar or exact address).
 */
export function IdCard({ data, width = 340, style, sample }: { data: IdCardData; width?: number; style?: StyleProp<ViewStyle>; sample?: boolean }) {
  const h = Math.round(width / 1.62);
  const photoW = Math.round(width * 0.25);
  const pill = PILL[!data.live ? 'OFF' : data.presence ?? 'LISTED'];
  return (
    <View
      accessible
      accessibilityLabel={`help work card. ${data.name}, ${data.work}${data.area ? `, ${data.area}` : ''}. ${data.idNumber}`}
      style={[{ width, height: h, borderRadius: 22, backgroundColor: colors.ink, overflow: 'hidden', shadowColor: '#3A2A12', shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 }, style]}
    >
      <Toran width={width} />
      {/* soft warm light in the corner, like lamp light on a signboard */}
      <View pointerEvents="none" style={{ position: 'absolute', right: -width * 0.25, bottom: -width * 0.3, width: width * 0.75, height: width * 0.75, borderRadius: width, backgroundColor: '#2A2116' }} />
      <View style={{ flex: 1, paddingHorizontal: 18, paddingTop: 30, paddingBottom: 16, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Mark size={20} />
          <T display weight={700} color="#fff" style={{ fontSize: 14, letterSpacing: -0.3 }}>help<T display weight={700} color={colors.marigold} style={{ fontSize: 14 }}>.</T></T>
          <T color="#BDB3A4" style={{ fontSize: 12 }}>Work card</T>
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, height: 22, borderRadius: 11, backgroundColor: pill.bg }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: pill.dot }} />
            <T weight={600} color={pill.fg} style={{ fontSize: 11, lineHeight: 14 }}>{sample ? 'Sample' : pill.label}</T>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ width: photoW, height: Math.round(photoW * 1.2), borderRadius: 14, backgroundColor: '#2E271E', borderWidth: 2, borderColor: colors.marigold, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {data.photo ? <Image source={{ uri: data.photo }} style={{ width: '100%', height: '100%' }} /> : <UserRound size={photoW * 0.45} color="#8C8273" />}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <T display weight={700} color="#fff" numberOfLines={1} style={{ fontSize: width > 300 ? 20 : 17, lineHeight: width > 300 ? 25 : 22, letterSpacing: -0.4 }}>{data.name}</T>
            <T weight={600} color="#FFC56B" numberOfLines={1} style={{ fontSize: 14 }}>{data.work}</T>
            {data.area ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <MapPin size={12} color="#BDB3A4" />
                <T color="#BDB3A4" numberOfLines={1} style={{ fontSize: 12.5, flexShrink: 1 }}>{data.area}</T>
              </View>
            ) : null}
            {data.recommends ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ThumbsUp size={12} color="#8FE0AE" />
                <T color="#8FE0AE" numberOfLines={1} style={{ fontSize: 12.5 }}>Recommended by {data.recommends} {data.recommends === 1 ? 'neighbour' : 'neighbours'}</T>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ gap: 1 }}>
            <T color="#8C8273" style={{ fontSize: 10.5 }}>help ID{data.since ? ` · since ${data.since}` : ''}</T>
            <T display weight={600} color="#F5EFE6" style={{ fontSize: 15, letterSpacing: 1.6, fontVariant: ['tabular-nums'] }}>{data.idNumber}</T>
          </View>
          {data.link ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              {data.hasVoice ? <T color="#FFC56B" align="right" style={{ fontSize: 10.5, lineHeight: 13, maxWidth: 52 }}>Scan to hear me</T> : null}
              <View style={{ borderRadius: 8, overflow: 'hidden' }}>
                <QrCode value={data.link} size={Math.round(width * 0.15)} pad={1} />
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
