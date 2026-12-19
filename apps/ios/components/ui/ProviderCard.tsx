import { workSince } from '@help/domain';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSession } from '@/lib/session';
import { Bookmark, Check, Heart, MapPin } from 'lucide-react-native';
import { api } from '@/lib/api';
import { feel } from '@/lib/feel';
import type { ProviderCard as PC } from '@help/types';
import { colors, tileColor } from '@/lib/theme';
import { distanceLabel, initials, priceLabel } from '@/lib/format';
import { Card } from './Card';
import { PresencePill } from './StatusPill';
import { Rating } from './Rating';
import { T } from './Text';

export function AvailabilityPill({ p }: { p: PC }) {
  return <PresencePill status={p.status} label={p.statusLabel} />;
}

const price = (p: PC) => (p.startingPricePaise == null ? null : priceLabel(p.startingPricePaise, p.startingPriceUnit === 'STARTING_AT' ? null : p.startingPriceUnit).replace(/^from /, ''));

/**
 * The one photo style for a person everywhere: soft-cornered square, photo or initials on a warm tone,
 * and a small green dot (not a banner) when they are available now.
 */
export function ProPhoto({ p, size, radius = 12 }: { p: Pick<PC, 'displayName' | 'avatarUrl' | 'availableNow' | 'categoryName'>; size: number; radius?: number }) {
  const [failed, setFailed] = React.useState(false);
  const c = tileColor(p.displayName);
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        {p.avatarUrl && !failed ? (
          <Image cachePolicy="memory-disk" contentFit="cover" transition={120} source={{ uri: p.avatarUrl }} onError={() => setFailed(true)} style={{ width: size, height: size }} accessibilityLabel={p.displayName} />
        ) : (
          <T weight={600} color={c.fg} style={{ fontSize: size * 0.32, lineHeight: size * 0.4 }}>{initials(p.displayName)}</T>
        )}
      </View>
    </View>
  );
}

/** Round profile photo with a thin neutral ring. No availability marks: the photo is about who the person is. */
export function RoundPhoto({ p, size }: { p: Pick<PC, 'displayName' | 'avatarUrl' | 'availableNow'>; size: number }) {
  const [failed, setFailed] = React.useState(false);
  const c = tileColor(p.displayName);
  const ring = colors.border;
  const inner = size - 8;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, overflow: 'hidden', backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        {p.avatarUrl && !failed
          ? <Image cachePolicy="memory-disk" contentFit="cover" transition={120} source={{ uri: p.avatarUrl }} onError={() => setFailed(true)} style={{ width: inner, height: inner }} accessibilityLabel={p.displayName} />
          : <T weight={600} color={c.fg} style={{ fontSize: inner * 0.34, lineHeight: inner * 0.44 }}>{initials(p.displayName)}</T>}
      </View>
    </View>
  );
}

function useMessage(p: PC) {
  const router = useRouter();
  const { requireAuth } = useSession();
  return () => { if (requireAuth()) router.push({ pathname: '/chat/[id]', params: { id: 'new', providerId: p.id, name: p.displayName, slug: p.slug } }); };
}

const shortMeta = (p: PC) => {
  return [distanceLabel(p.distanceKm) || p.locality || null].filter(Boolean).join(' · ');
};

/**
 * The one way a person is shown in lists (Discover, search, saved): round photo, name, the work they do
 * ("Plumber since 2024"), then rating, distance and price, with a Message button and a save heart.
 * Long-press adds them to Compare.
 */
export function ProviderCard({ p, onPress, saved, onToggleSave, compared, onToggleCompare }: { p: PC; onPress: () => void; saved?: boolean; onToggleSave?: () => void; compared?: boolean; onToggleCompare?: () => void; width?: number }) {
  const message = useMessage(p);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <Pressable onPress={onPress} onLongPress={onToggleCompare} accessibilityRole="button" accessibilityLabel={`${p.displayName}, ${workSince(p.categoryName, p.experienceYears)}`} accessibilityHint={onToggleCompare ? 'Long-press to compare' : undefined}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
        <RoundPhoto p={p} size={58} />
        <View style={{ flex: 1, gap: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T weight={600} numberOfLines={1} style={{ flexShrink: 1, fontSize: 15, lineHeight: 20 }}>{p.displayName}</T>
          </View>
          <T numberOfLines={2} color={colors.textSubtle} style={{ fontSize: 14, lineHeight: 18 }}>{workSince(p.categoryName, p.experienceYears)}</T>
          <T v="caption" numberOfLines={1}>{shortMeta(p)}{compared ? ' · In compare' : ''}{p.sponsored ? ' · Sponsored' : ''}</T>
          <View style={{ marginTop: 6 }}><LikeSave p={p} saved={saved} onToggleSave={onToggleSave} /></View>
        </View>
      </Pressable>
      <Pressable onPress={message} accessibilityRole="button" accessibilityLabel={`Message ${p.displayName}`}
        style={({ pressed }) => ({ height: 34, paddingHorizontal: 14, borderRadius: 10, backgroundColor: pressed ? '#000' : colors.ink, alignItems: 'center', justifyContent: 'center' })}>
        <T weight={600} color={colors.white} style={{ fontSize: 14, lineHeight: 18 }}>Message</T>
      </Pressable>
    </View>
  );
}

/** Like (red heart) and save (bookmark), each with its count. Used in list rows and on the profile. */
export function LikeSave({ p, saved, onToggleSave, size = 'sm' }: { p: Pick<PC, 'id' | 'displayName' | 'likeCount' | 'saveCount' | 'likedByMe'>; saved?: boolean; onToggleSave?: () => void; size?: 'sm' | 'lg' }) {
  const { requireAuth } = useSession();
  const [liked, setLiked] = useState(!!p.likedByMe);
  const [likes, setLikes] = useState(p.likeCount ?? 0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setLiked(!!p.likedByMe); setLikes(p.likeCount ?? 0); }, [p.likedByMe, p.likeCount]);
  // Saved state comes from the parent; nudge the count when it changes here.
  const first = useRef(saved);
  const saves = Math.max(0, (p.saveCount ?? 0) + (saved === first.current ? 0 : saved ? 1 : -1));
  const like = async () => {
    if (!requireAuth() || busy) return;
    const next = !liked;
    setLiked(next); setLikes((n) => n + (next ? 1 : -1)); setBusy(true); feel.select();
    try { const r = next ? await api.providers.recommend(p.id) : await api.providers.unrecommend(p.id); setLikes(r.count); }
    catch { setLiked(!next); setLikes((n) => n + (next ? -1 : 1)); }
    finally { setBusy(false); }
  };
  const big = size === 'lg';
  const box = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 5, height: big ? 44 : 32, paddingHorizontal: big ? 16 : 10, borderRadius: big ? 22 : 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white };
  const ic = big ? 20 : 16;
  const fs = big ? 15 : 13;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable onPress={() => void like()} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: liked }} accessibilityLabel={`${liked ? 'Unlike' : 'Like'} ${p.displayName}, ${likes} ${likes === 1 ? 'like' : 'likes'}`}
        style={({ pressed }) => [box, { opacity: pressed ? 0.7 : 1 }]}>
        <Heart size={ic} color={colors.danger} fill={liked ? colors.danger : 'transparent'} strokeWidth={2.2} />
        <T weight={600} style={{ fontSize: fs, fontVariant: ['tabular-nums'] }}>{likes}</T>
      </Pressable>
      {onToggleSave ? (
        <Pressable onPress={onToggleSave} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: !!saved }} accessibilityLabel={`${saved ? 'Remove from saved' : 'Save'} ${p.displayName}, ${saves} ${saves === 1 ? 'save' : 'saves'}`}
          style={({ pressed }) => [box, { opacity: pressed ? 0.7 : 1 }]}>
          <Bookmark size={ic} color={colors.ink} fill={saved ? colors.ink : 'transparent'} strokeWidth={2.2} />
          <T weight={600} style={{ fontSize: fs, fontVariant: ['tabular-nums'] }}>{saves}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface PersonLite { id: string; slug: string; displayName: string; avatarUrl: string | null; availableNow: boolean; verified: boolean }

/**
 * A person in a horizontal strip (home rows, "near you" strips): round photo, name, the work they do,
 * an optional detail line, and a Message button, like "suggested for you".
 */
export function PersonTile({ p, work, detail, onPress, width = 156 }: { p: PersonLite; work: string; detail?: string; onPress: () => void; width?: number }) {
  const router = useRouter();
  const { requireAuth } = useSession();
  const message = () => { if (requireAuth()) router.push({ pathname: '/chat/[id]', params: { id: 'new', providerId: p.id, name: p.displayName, slug: p.slug } }); };
  return (
    <View style={{ width, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 12, alignItems: 'center', gap: 8 }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${p.displayName}, ${work}`} style={({ pressed }) => ({ alignItems: 'center', gap: 6, width: '100%', opacity: pressed ? 0.7 : 1 })}>
        <RoundPhoto p={p} size={76} />
        <View style={{ alignItems: 'center', width: '100%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' }}>
            <T weight={600} numberOfLines={1} style={{ flexShrink: 1, fontSize: 14, lineHeight: 19 }}>{p.displayName}</T>
          </View>
          <T v="caption" numberOfLines={2} align="center" color={colors.textSubtle} style={{ minHeight: 34 }}>{work}</T>
          {detail ? <T v="caption" numberOfLines={1}>{detail}</T> : null}
        </View>
      </Pressable>
      <Pressable onPress={message} accessibilityRole="button" accessibilityLabel={`Message ${p.displayName}`}
        style={({ pressed }) => ({ alignSelf: 'stretch', height: 34, borderRadius: 10, backgroundColor: pressed ? '#000' : colors.ink, alignItems: 'center', justifyContent: 'center' })}>
        <T weight={600} color={colors.white} style={{ fontSize: 13, lineHeight: 17 }}>Message</T>
      </Pressable>
    </View>
  );
}

/** A full search result in a strip: the same PersonTile, with rating and distance. */
export function ProviderTile({ p, onPress, width = 156 }: { p: PC; onPress: () => void; width?: number }) {
  return <PersonTile p={{ ...p, verified: p.badges.identity }} work={workSince(p.categoryName, p.experienceYears)} detail={shortMeta(p)} onPress={onPress} width={width} />;
}
