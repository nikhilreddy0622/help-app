import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Image } from 'expo-image';
import { Camera, ChevronDown, Crosshair, ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import {
  ABOUT_LIMIT, EXPERIENCE_BUCKETS, GENDERS, LICENCE_OPTIONS, QUALIFICATIONS, REG_LANGUAGES, SERVICE_DELIVERY, WORK_SETUPS,
  experienceBucket, isRegulated, needsAddress, needsRadius, tasksFor, type ServiceDeliveryKey,
} from '@help/domain';
import { ProviderBasicsSchema, ProviderLocationSchema } from '@help/validation';
import MapView from '@/components/Map';
import { CatIcon } from '@/components/CategoryIcon';
import { TimeField } from '@/components/TimeField';
import { Avatar, Button, Chip, Input, Press, Sheet, T } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useCategories } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { colors, tileColor } from '@/lib/theme';
import { pickImage, takePhoto, uploadImage } from '@/lib/upload';
import { useRegisterSave, useStep, type Draft } from './ctx';
import { ServicePicker } from './setup';

/* ---------- small building blocks ---------- */

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label" weight={500} color={colors.text}>{label}</T>
      {children}
      {error ? <T v="caption" color={colors.danger}>{error}</T> : hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
}
function Choices<K extends string>({ options, value, onChange }: { options: readonly { key: K; label: string }[]; value?: K; onChange: (k: K) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map((o) => <Chip key={o.key} label={o.label} selected={value === o.key} onPress={() => onChange(o.key)} />)}</View>;
}
function Multi({ options, value, onChange }: { options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (x: string) => onChange(value.includes(x) ? value.filter((y) => y !== x) : [...value, x]);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map((o) => <Chip key={o} label={o} selected={value.includes(o)} onPress={() => toggle(o)} />)}</View>;
}
/** Free-text "Other" entry that adds a chip. */
function AddOther({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('');
  const add = () => { const s = v.trim(); if (s.length >= 2) onAdd(s.slice(0, 40)); setV(''); };
  return (
    <View style={{ height: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6 }}>
      <TextInput value={v} onChangeText={setV} onSubmitEditing={add} returnKeyType="done" placeholder={placeholder} placeholderTextColor={colors.textMuted} accessibilityLabel={placeholder}
        style={{ flex: 1, minWidth: 0, height: 46, fontFamily: 'Figtree_400Regular', fontSize: 15, color: colors.text }} />
      <Pressable onPress={add} accessibilityRole="button" accessibilityLabel="Add" hitSlop={8} style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted }}>
        <Plus size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}
const basicsBody = (d: Draft, headline: string) => ({
  displayName: d.displayName.trim(), headline, primaryCategoryId: d.primaryCategoryId!, experienceYears: d.experienceYears,
  bio: d.bio.trim() || undefined, languages: d.languages, qualifications: d.qualifications, avatarUrl: d.avatarUrl,
  gender: d.gender, currentlyWorking: d.currentlyWorking, qualificationLevel: d.qualificationLevel as never, licenceStatus: d.licenceStatus as never,
  licenceNumber: d.licenceNumber.trim() || undefined, workSetup: d.workSetup as never, serviceDelivery: d.serviceDelivery,
});
/** The headline is what customers read under the name: the specialisation if given, else the work. */
const headlineOf = (d: Draft, work?: string) => {
  const h = d.headline.trim();
  return h.length >= 3 ? h.slice(0, 100) : (work ?? 'Professional');
};

/* ---------- intro ---------- */

/** Nine kinds of work from the catalog, drawn like the Home sector tiles. */
function SectorMosaic() {
  const cats = useCategories();
  const groups = (cats.data ?? []).filter((c) => !c.parentId).slice(0, 9);
  if (!groups.length) return <View style={{ height: 8 }} />;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessible accessibilityLabel="Kinds of work on HelpBharat">
      {groups.map((g) => {
        const t = tileColor(g.name);
        return (
          <View key={g.id} style={{ width: '31.6%', aspectRatio: 1.05, borderRadius: 16, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
            <CatIcon name={g.icon} size={26} color={t.fg} />
            <T v="caption" align="center" numberOfLines={3} color={colors.text}>{g.name}</T>
          </View>
        );
      })}
    </View>
  );
}

export function RegisterIntro({ onStart }: { onStart: () => void }) {
  return (
    <View style={{ gap: 24, paddingTop: 8 }}>
      <SectorMosaic />
      <View style={{ gap: 10 }}>
        <T v="title" color={colors.text}>Turn your skills into opportunities</T>
        <T color={colors.textMuted}>Tell us what you know, what you do and what you can help others with. We'll help you find your professional category.</T>
      </View>
      <View style={{ gap: 6 }}>
        {['Basic info', 'Your work', 'Profile', 'Location and hours', 'Prices', 'Go live'].map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><T v="caption" weight={500} color={colors.text}>{i + 1}</T></View>
            <T color={colors.text}>{s}</T>
          </View>
        ))}
      </View>
      <Button size="lg" title="Start professional registration" onPress={onStart} />
    </View>
  );
}

/* ---------- Step 1: basic info ---------- */

export function StepBasic() {
  const { draft, patchDraft, provider, refresh } = useStep();
  const cats = useCategories();
  const [picker, setPicker] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const all = cats.data ?? [];
  const service = all.find((c) => c.id === draft.primaryCategoryId);
  const workLabel = draft.otherWork ? `Others (${service?.name ?? ''})` : service?.name;

  useRegisterSave(async () => {
    const e: Record<string, string> = {};
    if (draft.displayName.trim().length < 2) e.displayName = 'Enter your full name';
    if (!draft.gender) e.gender = 'Choose one';
    if (draft.currentlyWorking == null) e.working = 'Choose yes or no';
    if (!draft.primaryCategoryId) e.service = 'Choose what you do';
    if (draft.otherWork && draft.headline.trim().length < 3) e.headline = 'Tell us what work you do';
    setErrs(e);
    if (Object.keys(e).length) return false;
    const r = ProviderBasicsSchema.safeParse(basicsBody(draft, headlineOf(draft, service?.name)));
    if (!r.success) { Alert.alert('Check your details', r.error.issues[0]?.message ?? 'Invalid details'); return false; }
    try {
      if (provider) await api.providers.updateBasics(r.data); else await api.providers.create(r.data);
      await refresh();
      return true;
    } catch (x) { Alert.alert('Could not save', errorMessage(x)); return false; }
  });

  return (
    <View style={{ gap: 22 }}>
      <Input label="Full name" value={draft.displayName} onChangeText={(t) => patchDraft({ displayName: t })} error={errs.displayName} autoComplete="name" />
      <Field label="Gender" hint="Not shown on your profile" error={errs.gender}>
        <Choices options={GENDERS} value={draft.gender} onChange={(g) => patchDraft({ gender: g })} />
      </Field>
      <Field label="Are you currently working?" error={errs.working}>
        <Choices options={[{ key: 'Y', label: 'Yes' }, { key: 'N', label: 'No' }] as const} value={draft.currentlyWorking == null ? undefined : draft.currentlyWorking ? 'Y' : 'N'} onChange={(k) => patchDraft({ currentlyWorking: k === 'Y' })} />
      </Field>
      <Field label="Professional type" error={errs.service}>
        <Press onPress={() => setPicker(true)} accessibilityRole="button" accessibilityLabel={workLabel ? `Professional type: ${workLabel}. Change` : 'Choose your professional type'} scaleTo={0.99}
          style={{ minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: errs.service ? colors.danger : colors.border, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
          <T style={{ flex: 1 }} color={workLabel ? colors.text : colors.textMuted}>{workLabel ?? 'Choose your category and service'}</T>
          <ChevronDown size={18} color={colors.textMuted} />
        </Press>
      </Field>
      <Input label={draft.otherWork ? 'What work do you do?' : 'Short bio or specialisation'} value={draft.headline} maxLength={100} error={errs.headline}
        onChangeText={(t) => patchDraft({ headline: t })} placeholder={draft.otherWork ? 'e.g. Sign board painter' : 'e.g. Bathroom fittings and leak repair'} hint="Shown under your name" />
      <Field label="Years of experience">
        <Choices options={EXPERIENCE_BUCKETS.map((b) => ({ key: String(b.years), label: b.label }))} value={String(experienceBucket(draft.experienceYears))} onChange={(k) => patchDraft({ experienceYears: Number(k) })} />
      </Field>
      <ServicePicker visible={picker} onClose={() => setPicker(false)} selectedId={draft.otherWork ? undefined : draft.primaryCategoryId}
        onPick={(c) => patchDraft({ primaryCategoryId: c.id, otherWork: false })}
        onOther={(g) => patchDraft({ primaryCategoryId: g.id, otherWork: true })} />
    </View>
  );
}

/* ---------- Step 2: professional details ---------- */

export function StepDetails() {
  const { draft, patchDraft, provider, refresh } = useStep();
  const cats = useCategories();
  const all = cats.data ?? [];
  const mine = all.find((c) => c.id === draft.primaryCategoryId);
  const sectorId = mine?.parentId ?? mine?.id;
  // Services in the same field (same subgroup if there is one), the chosen one first.
  const services = useMemo(() => {
    const sibs = all.filter((c) => c.parentId && c.parentId === sectorId && (!mine?.parentId || !mine?.subgroup || c.subgroup === mine.subgroup)).map((c) => c.name);
    return [...new Set([...(mine?.parentId ? [mine.name] : []), ...sibs])].slice(0, 16);
  }, [all, sectorId, mine]);
  const [picked, setPicked] = useState<string[]>(() => {
    const s = draft.skills.filter((x) => services.includes(x));
    return s.length ? s : mine?.parentId ? [mine.name] : [];
  });
  const [extraSvc, setExtraSvc] = useState<string[]>(() => draft.skills.filter((x) => !services.includes(x) && !tasksFor([mine?.name ?? '']).includes(x)).slice(0, 0));
  const taskOpts = useMemo(() => tasksFor([...picked, ...extraSvc, mine?.name ?? '', draft.headline]), [picked, extraSvc, mine, draft.headline]);
  const [tasks, setTasks] = useState<string[]>(() => draft.skills.filter((x) => !services.includes(x)));
  const regulated = isRegulated(mine?.name, [...picked, draft.headline]);
  const licenceOpts = LICENCE_OPTIONS.filter((o) => !(regulated && o.key === 'NOT_APPLICABLE'));
  const [errs, setErrs] = useState<Record<string, string>>({});

  useRegisterSave(async () => {
    const e: Record<string, string> = {};
    const svc = [...picked, ...extraSvc];
    if (!svc.length) e.services = 'Choose at least one service';
    if (!draft.qualificationLevel) e.qual = 'Choose your highest qualification';
    if (!draft.licenceStatus) e.licence = 'Choose one';
    if (draft.licenceStatus === 'YES' && draft.licenceNumber.trim().length < 3) e.licenceNumber = 'Enter your licence or registration number';
    if (draft.licenceStatus === 'APPLIED' && draft.licenceNumber.trim().length < 3) e.licenceNumber = 'Enter your application reference';
    if (!draft.workSetup) e.setup = 'Choose how you work';
    setErrs(e);
    if (Object.keys(e).length) return false;
    const skills = [...new Set([...svc, ...tasks])].filter((s) => s.length >= 2).map((s) => s.slice(0, 40)).slice(0, 30);
    const quals = QUALIFICATIONS.find((q) => q.key === draft.qualificationLevel);
    const qualifications = draft.qualifications.length ? draft.qualifications : quals && quals.key !== 'EXPERIENCE' && quals.key !== 'OTHER' ? [quals.label] : [];
    if (!provider) return false;
    try {
      await api.providers.updateBasics(basicsBody({ ...draft, qualifications }, headlineOf(draft, mine?.name)));
      await api.providers.setSkills(skills);
      patchDraft({ skills, qualifications });
      await refresh();
      return true;
    } catch (x) { Alert.alert('Could not save', errorMessage(x)); return false; }
  });

  return (
    <View style={{ gap: 22 }}>
      <Field label="Which services do you provide?" hint="Choose all that apply" error={errs.services}>
        <Multi options={[...services, ...extraSvc]} value={[...picked, ...extraSvc]} onChange={(v) => { setPicked(v.filter((x) => services.includes(x))); setExtraSvc(v.filter((x) => !services.includes(x))); }} />
        <AddOther placeholder="Other service" onAdd={(s) => !extraSvc.includes(s) && setExtraSvc([...extraSvc, s])} />
      </Field>
      <Field label="Which tasks or specialisations?" hint="What customers can ask you for">
        <Multi options={[...new Set([...taskOpts, ...tasks])]} value={tasks} onChange={setTasks} />
        <AddOther placeholder="Add a task, e.g. geyser repair" onAdd={(s) => !tasks.includes(s) && setTasks([...tasks, s])} />
      </Field>
      <Field label="Highest qualification" error={errs.qual}>
        <Choices options={QUALIFICATIONS} value={draft.qualificationLevel as never} onChange={(k) => patchDraft({ qualificationLevel: k })} />
        {draft.qualificationLevel === 'OTHER' ? (
          <Input label="Your qualification" value={draft.qualifications[0] ?? ''} maxLength={120} onChangeText={(t) => patchDraft({ qualifications: t.trim() ? [t] : [] })} />
        ) : null}
      </Field>
      <Field label="Professional licence or government registration" error={errs.licence}
        hint={regulated ? 'This work needs a licence or registration. Without one, you can still list other services.' : 'Not needed for most work. Choose “Not applicable” if it doesn’t apply.'}>
        <Choices options={licenceOpts} value={draft.licenceStatus as never} onChange={(k) => patchDraft({ licenceStatus: k, ...(k === 'NO' || k === 'NOT_APPLICABLE' ? { licenceNumber: '' } : {}) })} />
        {draft.licenceStatus === 'YES' || draft.licenceStatus === 'APPLIED' ? (
          <Input label={draft.licenceStatus === 'YES' ? 'Licence or registration number' : 'Application reference'} value={draft.licenceNumber} maxLength={60}
            onChangeText={(t) => patchDraft({ licenceNumber: t })} error={errs.licenceNumber} hint="Private. Never shown to customers." autoCapitalize="characters" />
        ) : null}
      </Field>
      <Field label="Work setup" error={errs.setup}>
        <Choices options={WORK_SETUPS} value={draft.workSetup as never} onChange={(k) => patchDraft({ workSetup: k })} />
      </Field>
    </View>
  );
}

/* ---------- Step 3: profile ---------- */

export function StepProfile() {
  const { draft, patchDraft, provider, refresh } = useStep();
  const cats = useCategories();
  const mine = cats.data?.find((c) => c.id === draft.primaryCategoryId);
  const [busy, setBusy] = useState<'photo' | 'samples' | null>(null);
  const [sheet, setSheet] = useState(false);
  const [samples, setSamples] = useState<'Y' | 'N' | undefined>(provider?.portfolio.length ? 'Y' : undefined);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const langs = [...new Set([...REG_LANGUAGES, ...draft.languages])];

  const setPhoto = async (from: 'camera' | 'gallery') => {
    setSheet(false);
    try {
      const [f] = from === 'camera' ? await takePhoto({ aspect: [1, 1] }) : await pickImage({ aspect: [1, 1] });
      if (!f) return;
      setBusy('photo');
      patchDraft({ avatarUrl: await uploadImage(f, 'AVATAR') });
      setErrs((e) => ({ ...e, photo: '' }));
    } catch (e) { Alert.alert('Photo', errorMessage(e)); } finally { setBusy(null); }
  };
  const addSamples = async () => {
    try {
      const files = await pickImage({ multiple: true });
      if (!files.length) return;
      setBusy('samples');
      for (const f of files) { const url = await uploadImage(f, 'PORTFOLIO'); await api.providers.addPortfolio({ kind: 'IMAGE', url }); }
      await refresh();
    } catch (e) { Alert.alert('Upload', errorMessage(e)); } finally { setBusy(null); }
  };

  useRegisterSave(async () => {
    const e: Record<string, string> = {};
    if (!draft.avatarUrl) e.photo = 'Add a profile photo. Every professional needs one.';
    if (!draft.languages.length) e.langs = 'Choose at least one language';
    if (draft.bio.trim().length < 20) e.bio = 'Write a few lines about yourself';
    setErrs(e);
    if (Object.keys(e).length) return false;
    if (!provider) return false;
    try {
      await api.providers.updateBasics(basicsBody(draft, headlineOf(draft, mine?.name)));
      await refresh();
      return true;
    } catch (x) { Alert.alert('Could not save', errorMessage(x)); return false; }
  });

  const items = provider?.portfolio ?? [];
  return (
    <View style={{ gap: 22 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Press onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={draft.avatarUrl ? 'Change profile photo' : 'Add profile photo'} scaleTo={0.96}>
          <Avatar name={draft.displayName || '?'} url={draft.avatarUrl} size={112} rounded />
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Camera size={16} color="#fff" />
          </View>
        </Press>
        <T v="label" weight={500} color={colors.text}>Profile photo <T v="label" color={colors.danger}>*</T></T>
        <T v="caption" align="center" color={errs.photo ? colors.danger : colors.textMuted}>{busy === 'photo' ? 'Uploading…' : errs.photo || 'A clear photo of your face. Customers trust people they can see.'}</T>
      </View>
      <Field label="Languages you speak" error={errs.langs}>
        <Multi options={langs} value={draft.languages} onChange={(v) => patchDraft({ languages: v })} />
        <AddOther placeholder="Other language" onAdd={(s) => !draft.languages.includes(s) && patchDraft({ languages: [...draft.languages, s].slice(0, 10) })} />
      </Field>
      <View style={{ gap: 6 }}>
        <Input label="About yourself" multiline value={draft.bio} maxLength={ABOUT_LIMIT} error={errs.bio}
          onChangeText={(t) => patchDraft({ bio: t.slice(0, ABOUT_LIMIT) })}
          placeholder="Describe your experience, skills and what customers can expect from your service." />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <T v="caption" style={{ flex: 1 }}>For example: “8 years fixing taps, pipes and motors in homes. I come on time, explain the cost first and clean up after.”</T>
          <T v="caption" style={{ fontVariant: ['tabular-nums'] }}>{draft.bio.length}/{ABOUT_LIMIT}</T>
        </View>
      </View>
      <Field label="Upload work samples?" hint="Photos of your past work help customers choose you">
        <Choices options={[{ key: 'Y', label: 'Yes' }, { key: 'N', label: 'No' }] as const} value={samples} onChange={setSamples} />
        {samples === 'Y' ? (
          <View style={{ gap: 10 }}>
            {items.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {items.map((it) => (
                  <View key={it.id} style={{ width: '31.5%', aspectRatio: 1 }}>
                    <Image cachePolicy="memory-disk" contentFit="cover" source={{ uri: it.url }} style={{ flex: 1, borderRadius: 12 }} accessibilityLabel={it.title ?? 'Work sample'} />
                    <Pressable onPress={() => api.providers.deletePortfolio(it.id).then(refresh).catch((e) => Alert.alert('Could not remove', errorMessage(e)))} accessibilityRole="button" accessibilityLabel="Remove photo"
                      style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                      <Trash2 size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            <Button kind="secondary" title={busy === 'samples' ? 'Uploading…' : 'Add photos'} loading={busy === 'samples'} icon={<ImagePlus size={18} color={colors.text} />} onPress={addSamples} />
          </View>
        ) : null}
      </Field>
      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Profile photo">
        <View style={{ gap: 10 }}>
          <Button title="Take a photo" icon={<Camera size={18} color="#fff" />} onPress={() => setPhoto('camera')} />
          <Button kind="secondary" title="Choose from gallery" icon={<ImagePlus size={18} color={colors.text} />} onPress={() => setPhoto('gallery')} />
        </View>
      </Sheet>
    </View>
  );
}

/* ---------- Step 4: location and availability ---------- */

const DAY_KEYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES: Record<number, string> = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
const RADII = [3, 5, 10, 25];
type Hours = { start: number; end: number };

export function StepPlace() {
  const { draft, patchDraft, provider, refresh } = useStep();
  const loc = useLocation();
  const [mode, setMode] = useState<ServiceDeliveryKey | undefined>(draft.serviceDelivery);
  const [pt, setPt] = useState({ lat: provider?.lat ?? loc.coords.lat, lng: provider?.lng ?? loc.coords.lng });
  const [address, setAddress] = useState(provider?.locality ?? '');
  const [city, setCity] = useState(provider?.city ?? loc.place?.city ?? '');
  const [pin, setPin] = useState(provider?.pinCode ?? loc.place?.pin ?? '');
  const [radius, setRadius] = useState(provider?.serviceRadiusKm ?? 5);
  const [areas, setAreas] = useState<string[]>(provider?.areasServed ?? []);
  const [days, setDays0] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [hours, setHours0] = useState<Hours>({ start: 540, end: 1140 });
  const [perDay, setPerDay0] = useState(false);
  const [dayHours, setDayHours0] = useState<Record<number, Hours>>({});
  // Existing hours (possibly with breaks) are kept unless the person changes them here.
  const [hadRules, setHadRules] = useState(false);
  const [touched, setTouched] = useState(false);
  const touch = <A,>(f: (a: A) => void) => (a: A) => { setTouched(true); f(a); };
  const setDays = touch(setDays0), setHours = touch(setHours0), setPerDay = touch(setPerDay0), setDayHours = touch(setDayHours0);
  useEffect(() => {
    if (!provider) return;
    api.availability.mine().then((a) => {
      if (!a.rules.length) return;
      setHadRules(true);
      const first = new Map<number, Hours>();
      for (const r of a.rules) {
        const h = first.get(r.weekday);
        first.set(r.weekday, h ? { start: Math.min(h.start, r.startMinute), end: Math.max(h.end, r.endMinute) } : { start: r.startMinute, end: r.endMinute });
      }
      const ds = [...first.keys()];
      const hs = [...first.values()];
      setDays0(ds);
      const same = hs.every((h) => h.start === hs[0]!.start && h.end === hs[0]!.end);
      setHours0(hs[0]!);
      if (!same) { setPerDay0(true); setDayHours0(Object.fromEntries(first)); }
    }).catch(() => { /* keep defaults */ });
  }, [provider?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [locating, setLocating] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});

  const fill = async (p: { lat: number; lng: number }) => {
    setPt(p);
    try {
      const g = await api.discovery.reverseGeocode(p);
      if (g.city) setCity(g.city);
      if (g.pinCode) setPin(g.pinCode);
      if (g.locality) setAddress((a) => a || g.locality!);
    } catch { /* keep what was typed */ }
  };
  const here = async () => {
    setLocating(true);
    try { const p = await loc.useCurrentLocation(); await fill({ lat: p.lat, lng: p.lng }); } catch (e) { Alert.alert('Location', errorMessage(e)); } finally { setLocating(false); }
  };
  const allDays = days.length === 7;

  useRegisterSave(async () => {
    const e: Record<string, string> = {};
    if (!mode) e.mode = 'Choose where you serve customers';
    if (!/^\d{6}$/.test(pin)) e.pin = 'Enter a 6-digit PIN code';
    if (city.trim().length < 2) e.city = 'Enter your city';
    if (!days.length) e.days = 'Choose at least one day';
    const bad = days.some((d) => { const h = perDay ? dayHours[d] ?? hours : hours; return h.end <= h.start; });
    if (bad) e.hours = 'End time must be after start time';
    setErrs(e);
    if (Object.keys(e).length || !mode) return false;
    // Online-only: no address. Place them by PIN so nearby searches still work.
    let at = pt;
    if (!needsAddress(mode) || !provider?.lat) {
      try { const g = await api.discovery.geocodePin(pin); at = { lat: g.lat, lng: g.lng }; } catch { /* keep the map point */ }
    }
    const r = ProviderLocationSchema.safeParse({
      city: city.trim(), pinCode: pin, locality: needsAddress(mode) ? address.trim() || undefined : undefined, lat: at.lat, lng: at.lng,
      serviceRadiusKm: needsRadius(mode) ? radius : 10, serviceMode: mode === 'ONLINE' ? 'REMOTE' : 'ONSITE', areasServed: needsRadius(mode) ? areas : [],
    });
    if (!r.success) { Alert.alert('Check your location', r.error.issues[0]?.message ?? 'Invalid location'); return false; }
    try {
      patchDraft({ serviceDelivery: mode });
      if (provider?.primaryCategoryId) await api.providers.updateBasics({ serviceDelivery: mode });
      await api.providers.setLocation(r.data);
      if (touched || !hadRules) await api.availability.set({ timezone: 'Asia/Kolkata', appointmentOnly: false, rules: days.map((d) => { const h = perDay ? dayHours[d] ?? hours : hours; return { weekday: d, startMinute: h.start, endMinute: h.end }; }) });
      await refresh();
      return true;
    } catch (x) { Alert.alert('Could not save', errorMessage(x)); return false; }
  });

  return (
    <View style={{ gap: 22 }}>
      <Field label="Where do you serve customers?" error={errs.mode}>
        <Choices options={SERVICE_DELIVERY} value={mode} onChange={setMode} />
      </Field>
      {mode ? (
        <>
          {needsAddress(mode) ? (
            <View style={{ gap: 10 }}>
              <T v="label" weight={500} color={colors.text}>{mode === 'CUSTOMER_LOCATION' ? 'Your base location' : 'Workplace address'}</T>
              <Button kind="secondary" title={locating ? 'Finding you…' : 'Use my current location'} loading={locating} icon={<Crosshair size={18} color={colors.text} />} onPress={here} />
              <View style={{ height: 180, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <MapView style={{ flex: 1 }} center={pt} zoom={14} pickable onPick={fill} />
              </View>
              <T v="caption">Tap the map to move the pin. Customers only see your area, never your exact address.</T>
              <Input label={mode === 'CUSTOMER_LOCATION' ? 'Area' : 'Address and area'} value={address} onChangeText={setAddress} maxLength={120} placeholder="e.g. 12th Main, Indiranagar" />
            </View>
          ) : <T color={colors.textMuted}>Online only, so no address is needed. Your city and PIN help nearby customers find you.</T>}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Input label="City" value={city} onChangeText={setCity} error={errs.city} /></View>
            <View style={{ width: 130 }}><Input label="PIN code" keyboardType="number-pad" maxLength={6} value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ''))} error={errs.pin} /></View>
          </View>
          {needsRadius(mode) ? (
            <Field label="How far will you travel?">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{RADII.map((r) => <Chip key={r} label={`${r} km`} selected={radius === r} onPress={() => setRadius(r)} />)}</View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{areas.map((a) => <Chip key={a} selected label={a} icon={<X size={12} color="#fff" />} onPress={() => setAreas(areas.filter((x) => x !== a))} />)}</View>
              <AddOther placeholder="Add an area you serve" onAdd={(s) => !areas.includes(s) && setAreas([...areas, s].slice(0, 30))} />
            </Field>
          ) : null}
        </>
      ) : null}
      <Field label="Days available" error={errs.days}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="All days" selected={allDays} onPress={() => setDays(allDays ? [] : [...DAY_KEYS])} />
          {DAY_KEYS.map((d) => <Chip key={d} label={DAY_NAMES[d]!} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />)}
        </View>
      </Field>
      <Field label="Working hours" error={errs.hours}>
        {!perDay ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><TimeField label="Start" minutes={hours.start} onChange={(m) => setHours({ ...hours, start: m })} /></View>
            <View style={{ flex: 1 }}><TimeField label="End" minutes={hours.end} onChange={(m) => setHours({ ...hours, end: m })} /></View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {DAY_KEYS.filter((d) => days.includes(d)).map((d) => {
              const h = dayHours[d] ?? hours;
              return (
                <View key={d} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                  <T style={{ width: 40, paddingBottom: 14 }} weight={500} color={colors.text}>{DAY_NAMES[d]}</T>
                  <View style={{ flex: 1 }}><TimeField label="Start" minutes={h.start} onChange={(m) => setDayHours({ ...dayHours, [d]: { ...h, start: m } })} /></View>
                  <View style={{ flex: 1 }}><TimeField label="End" minutes={h.end} onChange={(m) => setDayHours({ ...dayHours, [d]: { ...h, end: m } })} /></View>
                </View>
              );
            })}
          </View>
        )}
        <Button kind="ghost" size="sm" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} title={perDay ? 'Same hours every day' : 'Different hours on some days'} onPress={() => setPerDay(!perDay)} />
      </Field>
    </View>
  );
}
