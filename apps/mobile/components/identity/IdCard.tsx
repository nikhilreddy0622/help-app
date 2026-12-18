import React from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { MapPin, UserRound } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { Mark } from '../Logo';
import { T } from '../ui/Text';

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

/**
 * The help card (owner sketch, 2026-12-18): photo on the left; name, work and area on the right;
 * the state-coded help ID bottom-left and the "help Bharat" mark bottom-right. Ink card, marigold accents.
 * Shows only public facts (never phone, Aadhaar or exact address).
 */
export function IdCard({ data, width = 340, style, sample }: { data: IdCardData; width?: number; style?: StyleProp<ViewStyle>; sample?: boolean }) {
  const h = Math.round(width / 1.62);
  const photoW = Math.round(width * 0.27);
  const big = width > 300;
  return (
    <View
      accessible
      accessibilityLabel={`help card. ${data.name}, ${data.work}${data.area ? `, ${data.area}` : ''}. ${data.idNumber}`}
      style={[{ width, height: h, borderRadius: 22, backgroundColor: colors.ink, overflow: 'hidden', shadowColor: '#3A2A12', shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 }, style]}
    >
      {/* soft warm light in the corner, like lamp light on a signboard */}
      <View pointerEvents="none" style={{ position: 'absolute', right: -width * 0.25, bottom: -width * 0.3, width: width * 0.75, height: width * 0.75, borderRadius: width, backgroundColor: '#2A2116' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: colors.marigold }} />
      {sample ? <T weight={600} color="#BDB3A4" style={{ position: 'absolute', top: 12, right: 16, fontSize: 11 }}>Sample</T> : null}
      <View style={{ flex: 1, paddingHorizontal: 18, paddingTop: 22, paddingBottom: 14, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ width: photoW, height: Math.round(photoW * 1.15), borderRadius: 14, backgroundColor: '#2E271E', borderWidth: 2, borderColor: colors.marigold, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {data.photo ? <Image source={{ uri: data.photo }} style={{ width: '100%', height: '100%' }} /> : <UserRound size={photoW * 0.45} color="#8C8273" />}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <T display weight={700} color="#fff" numberOfLines={2} style={{ fontSize: big ? 21 : 17, lineHeight: big ? 26 : 22, letterSpacing: -0.4 }}>{data.name}</T>
            <T weight={600} color="#FFC56B" numberOfLines={1} style={{ fontSize: big ? 15 : 13.5 }}>{data.work}</T>
            {data.area ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <MapPin size={13} color="#BDB3A4" />
                <T color="#BDB3A4" numberOfLines={1} style={{ fontSize: 13, flexShrink: 1 }}>{data.area}</T>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ gap: 1 }}>
            <T color="#8C8273" style={{ fontSize: 10.5 }}>help ID</T>
            <T display weight={600} color="#F5EFE6" style={{ fontSize: big ? 15 : 13.5, letterSpacing: 1.4, fontVariant: ['tabular-nums'] }}>{data.idNumber}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Mark size={big ? 20 : 17} />
            <T display weight={700} color="#fff" style={{ fontSize: big ? 15 : 13.5, letterSpacing: -0.3 }}>help <T display weight={700} color={colors.marigold} style={{ fontSize: big ? 15 : 13.5 }}>Bharat</T></T>
          </View>
        </View>
      </View>
    </View>
  );
}
