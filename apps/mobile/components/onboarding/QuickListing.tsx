import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions, Platform, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, ChevronDown, ImagePlus, Lock, MapPin, UserRound } from 'lucide-react-native';
import { Image } from 'expo-image';
import { EXPERIENCE_BUCKETS, SERVICE_DELIVERY, formatHelpId, shortWork, isRegulated, workSince, type ServiceDeliveryKey } from '@help/domain';
import { QuickListingSchema, isValidAadhaar } from '@help/validation';
import MapView from '@/components/Map';
import { Screen } from '@/components/Screen';
import { Button, Chip, Input, Press, Sheet, T } from '@/components/ui';
import { IdCard } from '@/components/identity/IdCard';
import { PayPlan } from '@/components/identity/PayPlan';
import { Celebrate } from '@/components/identity/Celebrate';
import { api, errorMessage, setKv } from '@/lib/api';
import { feel } from '@/lib/feel';
import { useCategories } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';
import { pickImage, takePhoto, uploadImage } from '@/lib/upload';
import { ServicePicker } from './setup';

const WEB_BASE = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://www.helpbharath.com';
type Errs = Partial<Record<'photo' | 'name' | 'work' | 'workTitle' | 'place' | 'pin' | 'aadhaar' | 'licence' | 'delivery', string>>;

/** "2341 2341 2346" as you type; digits only, 12 max. */
const groupAadhaar = (s: string) => s.replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ');

function Label({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <T display weight={700} color="#fff" style={{ fontSize: 12.5, lineHeight: 16 }}>{n}</T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="heading" style={{ fontSize: 17 }}>{title}</T>
        {hint ? <T v="caption">{hint}</T> : null}
      </View>
    </View>
  );
}
const Err = ({ m }: { m?: string }) => (m ? <T v="caption" color={colors.danger} style={{ marginLeft: 38 }}>{m}</T> : null);

/**
 * One page to get a work card (owner 2026-12-17): photo, name, work, years, where and how, Aadhaar. Then pay ₹9 and go live.
 * Everything else (prices, hours, about, work photos) is optional and lives on "My page" afterwards.
 */
export function QuickListing() {
  const router = useRouter();
  const qc = useQueryClient();
  const { me, refreshMe, switchMode } = useSession();
  const loc = useLocation();
  const cats = useCategories();
  const mine = useQuery({ queryKey: ['my-provider'], queryFn: () => api.providers.mine(), enabled: !!me });
  const subQ = useQuery({ queryKey: ['my-subscription'], queryFn: () => api.subscriptions.mine(), enabled: !!me });

  const [photo, setPhoto] = useState<string | undefined>(me?.avatarUrl ?? undefined);
  const [name, setName] = useState(me?.name ?? '');
  const [catId, setCatId] = useState<string | undefined>();
  const [workTitle, setWorkTitle] = useState('');
  const [other, setOther] = useState(false);
  const [years, setYears] = useState<number | undefined>();
  const [delivery, setDelivery] = useState<ServiceDeliveryKey | undefined>();
  const [place, setPlace] = useState<{ lat: number; lng: number; city: string; pin: string; locality: string } | null>(null);
  const [aadhaar, setAadhaar] = useState('');
  const [aadhaarOnFile, setAadhaarOnFile] = useState<string | null>(null);
  const [licence, setLicence] = useState('');
  const [errs, setErrs] = useState<Errs>({});
  const [busy, setBusy] = useState<'photo' | 'save' | 'place' | null>(null);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [picker, setPicker] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [stage, setStage] = useState<'form' | 'pay' | 'done'>('form');
  const [hydrated, setHydrated] = useState(false);

  // Prefill from an existing profile (people coming back to edit or finish).
  useEffect(() => {
    if (hydrated || mine.isPending) return;
    const p = mine.data;
    if (p) {
      setPhoto(p.avatarUrl ?? undefined); setName(p.displayName); setCatId(p.primaryCategoryId ?? undefined);
      setYears(p.experienceYears); setDelivery((p.details.serviceDelivery as ServiceDeliveryKey | null) ?? undefined);
      setLicence(p.details.licenceNumber ?? ''); setAadhaarOnFile(p.details.aadhaarLast4);
      if (p.lat != null && p.lng != null) setPlace({ lat: p.lat, lng: p.lng, city: p.city ?? '', pin: p.pinCode ?? '', locality: p.locality ?? '' });
    }
    setHydrated(true);
  }, [mine.data, mine.isPending, hydrated]);

  // Use the latest account photo/name (e.g. from Google sign-in) when the form is still empty.
  useEffect(() => { void refreshMe(); }, [refreshMe]);
  useEffect(() => {
    if (!photo && me?.avatarUrl) setPhoto(me.avatarUrl);
    if (!name && me?.name) setName(me.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.avatarUrl, me?.name]);

  // Where: start from the phone's location (already detected on app open).
  const fillPlace = async (pt: { lat: number; lng: number }) => {
    setBusy('place');
    try {
      const g = await api.discovery.reverseGeocode(pt);
      setPlace({ lat: pt.lat, lng: pt.lng, city: g.city ?? '', pin: g.pinCode ?? '', locality: g.locality ?? '' });
      setErrs((e) => ({ ...e, place: undefined, pin: undefined }));
    } catch {
      setPlace({ lat: pt.lat, lng: pt.lng, city: '', pin: '', locality: '' });
    } finally { setBusy(null); }
  };
  useEffect(() => {
    if (!hydrated || place || loc.detecting) return;
    void fillPlace(loc.coords);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, loc.detecting]);

  const cat = cats.data?.find((c) => c.id === catId);
  const group = cat?.parentId ? cats.data?.find((c) => c.id === cat.parentId) : null;
  const workName = other ? workTitle.trim() : cat?.name ?? '';
  const regulated = isRegulated(workName || cat?.name, cat?.keywords ?? []);
  const areaLine = place ? [place.locality, place.city].filter(Boolean).join(', ') : null;
  const card = useMemo(() => ({
    name: name.trim() || 'Your name',
    work: workName ? workSince(shortWork(workName), years) : 'Your work',
    area: areaLine,
    photo,
    idNumber: formatHelpId(mine.data?.helpId),
    since: new Date(mine.data?.memberSince ?? Date.now()).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    live: !!mine.data?.isDiscoverable,
  }), [name, workName, years, areaLine, photo, mine.data]);

  const choosePhoto = async (from: 'camera' | 'gallery') => {
    setPhotoSheet(false);
    try {
      const [f] = from === 'camera' ? await takePhoto({ aspect: [1, 1] }) : await pickImage({ aspect: [1, 1] });
      if (!f) return;
      setBusy('photo');
      setPhoto(await uploadImage(f, 'AVATAR'));
      setErrs((e) => ({ ...e, photo: undefined }));
      feel.select();
    } catch (e) { Alert.alert('Photo', errorMessage(e)); } finally { setBusy(null); }
  };

  const submit = async () => {
    const e: Errs = {};
    if (!photo) e.photo = 'Add your photo. People trust a face.';
    if (name.trim().length < 2) e.name = 'Enter your full name';
    if (!catId) e.work = 'Choose your work';
    if (other && workTitle.trim().length < 2) e.workTitle = 'Write what work you do';
    if (!delivery) e.delivery = 'Choose how you work';
    if (!place) e.place = 'Set where you work';
    else if (!/^[1-9]\d{5}$/.test(place.pin)) e.pin = 'Enter your 6-digit PIN code';
    const aRaw = aadhaar.replace(/\s/g, '');
    if (!aadhaarOnFile || aRaw) { if (!isValidAadhaar(aRaw)) e.aadhaar = aRaw.length === 12 ? 'This Aadhaar number is not valid. Check the digits.' : 'Enter your 12-digit Aadhaar number'; }
    if (regulated && licence.trim().length < 3) e.licence = 'This work needs your licence or registration number';
    setErrs(e);
    if (Object.keys(e).length) { feel.warn(); return; }
    if (!aRaw && aadhaarOnFile) { e.aadhaar = 'Enter your Aadhaar number again to save changes'; setErrs(e); feel.warn(); return; }
    const body = {
      displayName: name.trim(), avatarUrl: photo!, primaryCategoryId: catId!, workTitle: other ? workTitle.trim() : undefined,
      experienceYears: years ?? 0, serviceDelivery: delivery!, city: place!.city || 'Unknown', pinCode: place!.pin, locality: place!.locality || undefined,
      lat: place!.lat, lng: place!.lng, aadhaar: aRaw, licenceNumber: regulated ? licence.trim() : undefined, languages: [],
    };
    const parsed = QuickListingSchema.safeParse(body);
    if (!parsed.success) { Alert.alert('Check your details', parsed.error.issues[0]?.message ?? 'Something is missing'); return; }
    setBusy('save');
    try {
      await api.providers.quick(body);
      await setKv('help.onboardDraft', null);
      await qc.invalidateQueries();
      await refreshMe();
      const fresh = await mine.refetch();
      setAadhaar('');
      setAadhaarOnFile(fresh.data?.details.aadhaarLast4 ?? null);
      if (subQ.data?.entitled) { setStage('done'); return; }
      feel.success();
      setStage('pay');
    } catch (x) {
      feel.warn();
      Alert.alert('Could not save', errorMessage(x));
    } finally { setBusy(null); }
  };

  const finish = async () => { setStage('form'); await switchMode('provider'); };
  const cardW = Math.min(Dimensions.get('window').width - 40, 360);

  return (
    <Screen title={mine.data ? 'Your work card' : 'Get your work card'} keyboard contentStyle={{ padding: 20, gap: 26, paddingBottom: 48 }}
      footer={stage === 'form' ? <Button size="lg" title={mine.data?.isDiscoverable ? 'Save changes' : 'Continue · ₹9/month'} loading={busy === 'save'} onPress={submit} /> : null}>
      {/* Live preview: the card fills in as you type. */}
      <View style={{ alignItems: 'center', gap: 10 }}>
        <IdCard data={card} width={cardW} />
        <T v="caption" align="center">This is how your work card looks. It fills in as you type.</T>
      </View>

      {/* 1. Photo */}
      <View style={{ gap: 12 }}>
        <Label n={1} title="Your photo" hint="A clear photo of your face" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginLeft: 38 }}>
          <Press onPress={() => setPhotoSheet(true)} feedback="tap" accessibilityRole="button" accessibilityLabel={photo ? 'Change photo' : 'Add photo'}
            style={{ width: 88, height: 88, borderRadius: 24, backgroundColor: colors.white, borderWidth: 2, borderStyle: photo ? 'solid' : 'dashed', borderColor: errs.photo ? colors.danger : photo ? colors.ink : colors.borderStrong, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {busy === 'photo' ? <ActivityIndicator color={colors.ink} /> : photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} /> : <UserRound size={34} color={colors.borderStrong} />}
          </Press>
          <View style={{ flex: 1, gap: 8 }}>
            <Button kind="secondary" size="sm" title={photo ? 'Change photo' : 'Add photo'} icon={<Camera size={16} color={colors.text} />} onPress={() => setPhotoSheet(true)} style={{ alignSelf: 'flex-start' }} />
          </View>
        </View>
        <Err m={errs.photo} />
      </View>

      {/* 2. Name */}
      <View style={{ gap: 12 }}>
        <Label n={2} title="Your name" hint="As people know you" />
        <View style={{ marginLeft: 38 }}>
          <Input value={name} onChangeText={(t) => { setName(t); if (errs.name) setErrs((e) => ({ ...e, name: undefined })); }} placeholder="Full name" autoCapitalize="words" autoComplete="name" error={errs.name} maxLength={80} />
        </View>
      </View>

      {/* 3. Work */}
      <View style={{ gap: 12 }}>
        <Label n={3} title="Your work" hint="Farming, plumbing, teaching, tailoring… anything" />
        <View style={{ marginLeft: 38, gap: 10 }}>
          <Press onPress={() => setPicker(true)} feedback="tap" accessibilityRole="button" accessibilityLabel={cat ? `Work: ${other ? workTitle || group?.name : cat.name}. Change` : 'Choose your work'}
            style={{ minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: errs.work ? colors.danger : colors.border, backgroundColor: colors.white, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T weight={cat ? 600 : 400} color={cat ? colors.text : colors.textMuted} numberOfLines={1}>{cat ? (other ? `Other · ${cat.name}` : cat.name) : 'Choose your work'}</T>
              {cat && group && !other ? <T v="caption" numberOfLines={1}>{group.name}</T> : null}
            </View>
            <ChevronDown size={18} color={colors.text} />
          </Press>
          {other ? <Input value={workTitle} onChangeText={setWorkTitle} placeholder="What work do you do? e.g. Paddy farmer" error={errs.workTitle} maxLength={100} /> : null}
          {errs.work ? <T v="caption" color={colors.danger}>{errs.work}</T> : null}
        </View>
      </View>

      {/* 4. Years */}
      <View style={{ gap: 12 }}>
        <Label n={4} title="How long have you done this work?" />
        <View style={{ marginLeft: 38, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EXPERIENCE_BUCKETS.map((b) => <Chip key={b.label} label={b.label} selected={years != null && (years === b.years || (b.years === 0 ? years <= 1 : b.years === 3 ? years >= 2 && years < 5 : b.years === 7 ? years >= 5 && years < 10 : years >= 10))} onPress={() => setYears(b.years)} />)}
        </View>
      </View>

      {/* 5. Where and how */}
      <View style={{ gap: 12 }}>
        <Label n={5} title="Where you work" hint="Only your area is shown, never your address" />
        <View style={{ marginLeft: 38, gap: 12 }}>
          <View style={{ borderRadius: 16, borderWidth: 1.5, borderColor: errs.place ? colors.danger : colors.border, backgroundColor: colors.white, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><MapPin size={18} color={colors.brand} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              {busy === 'place' || (!place && loc.detecting) ? <T color={colors.textMuted}>Finding your location…</T> : (
                <>
                  <T weight={600} numberOfLines={1}>{areaLine || 'Location not set'}</T>
                  {place?.pin ? <T v="caption">PIN {place.pin}</T> : null}
                </>
              )}
            </View>
            <Button kind="secondary" size="sm" title={place ? 'Change' : 'Set'} onPress={() => setMapOpen(true)} />
          </View>
          {place && !/^[1-9]\d{5}$/.test(place.pin) ? (
            <Input label="PIN code" value={place.pin} onChangeText={(t) => setPlace({ ...place, pin: t.replace(/\D/g, '').slice(0, 6) })} keyboardType="number-pad" maxLength={6} placeholder="6-digit PIN" error={errs.pin} />
          ) : null}
          <T weight={600} color={colors.textSubtle} style={{ marginTop: 4 }}>How do you work?</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SERVICE_DELIVERY.map((d) => <Chip key={d.key} label={d.label} selected={delivery === d.key} onPress={() => { setDelivery(d.key); setErrs((e) => ({ ...e, delivery: undefined })); }} />)}
          </View>
          {errs.delivery ? <T v="caption" color={colors.danger}>{errs.delivery}</T> : null}
        </View>
      </View>

      {/* 6. Aadhaar */}
      <View style={{ gap: 12 }}>
        <Label n={6} title="Aadhaar number" hint="Required for every work card" />
        <View style={{ marginLeft: 38, gap: 8 }}>
          <Input value={aadhaar} onChangeText={(t) => { setAadhaar(groupAadhaar(t)); if (errs.aadhaar) setErrs((e) => ({ ...e, aadhaar: undefined })); }}
            placeholder={aadhaarOnFile ? `On file: XXXX XXXX ${aadhaarOnFile}` : '1234 5678 9012'} keyboardType="number-pad" maxLength={14}
            secureTextEntry={Platform.OS !== 'web' && aadhaar.length === 14} error={errs.aadhaar} accessibilityLabel="Aadhaar number" />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Lock size={14} color={colors.textMuted} style={{ marginTop: 2 }} />
            <T v="caption" style={{ flex: 1 }}>We keep only the last 4 digits. Your Aadhaar is never shown to anyone.</T>
          </View>
        </View>
      </View>

      {regulated ? (
        <View style={{ gap: 12 }}>
          <Label n={7} title="Licence or registration number" hint="Needed for medical, legal and similar work" />
          <View style={{ marginLeft: 38 }}>
            <Input value={licence} onChangeText={setLicence} placeholder="e.g. TSMC/12345" autoCapitalize="characters" error={errs.licence} maxLength={60} />
          </View>
        </View>
      ) : null}

      <T v="caption" align="center">Prices, hours, photos of your work and more can be added later from My page.</T>

      {/* Sheets */}
      <Sheet visible={photoSheet} onClose={() => setPhotoSheet(false)} title="Your photo">
        <View style={{ gap: 10 }}>
          {Platform.OS !== 'web' ? <Button kind="secondary" size="lg" title="Take a photo" icon={<Camera size={18} color={colors.text} />} onPress={() => void choosePhoto('camera')} /> : null}
          <Button kind="secondary" size="lg" title="Choose from gallery" icon={<ImagePlus size={18} color={colors.text} />} onPress={() => void choosePhoto('gallery')} />
        </View>
      </Sheet>
      <ServicePicker visible={picker} onClose={() => setPicker(false)} selectedId={catId}
        onPick={(c) => { setCatId(c.id); setOther(false); setErrs((e) => ({ ...e, work: undefined })); }}
        onOther={(g) => { setCatId(g.id); setOther(true); setErrs((e) => ({ ...e, work: undefined })); }} />
      <Sheet visible={mapOpen} onClose={() => setMapOpen(false)} title="Tap where you work">
        <View style={{ gap: 12 }}>
          <View style={{ height: 320, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surfaceMuted }}>
            <MapView style={{ flex: 1 }} center={place ?? loc.coords} zoom={14} pickable onPick={(p) => void fillPlace(p)} />
          </View>
          <T v="caption" align="center">{busy === 'place' ? 'Finding the area…' : areaLine ? `${areaLine}${place?.pin ? ` · ${place.pin}` : ''}` : 'Tap the map to choose'}</T>
          <Button size="lg" title="Use this place" disabled={!place || busy === 'place'} onPress={() => setMapOpen(false)} />
        </View>
      </Sheet>
      <Sheet visible={stage === 'pay'} onClose={() => setStage('form')} title="Go live on help">
        <View style={{ gap: 16 }}>
          <T color={colors.textSubtle}>Your page is saved. Choose a plan to show up when people near you search.</T>
          <PayPlan onPaid={() => setStage('done')} onRazorpay={() => { setStage('form'); router.push('/subscription'); }} />
          <Button kind="ghost" title="I'll pay later" onPress={() => void finish()} />
        </View>
      </Sheet>
      <Celebrate visible={stage === 'done'} card={{ ...card, live: true }} shareUrl={mine.data ? `${WEB_BASE}/professionals/${mine.data.slug}` : undefined} onDone={() => void finish()} />
    </Screen>
  );
}
