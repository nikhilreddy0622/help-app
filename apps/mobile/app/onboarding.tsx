import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Screen } from '@/components/Screen';
import { BrandLoader } from '@/components/Logo';
import { Button, ErrorState, Stepper, T } from '@/components/ui';
import { Ctx, EMPTY_DRAFT, type Draft } from '@/components/onboarding/ctx';
import { StepAbout, StepWhere, StepYou } from '@/components/onboarding/setup';
import { RegisterIntro, StepBasic, StepDetails, StepPlace, StepProfile } from '@/components/onboarding/register';
import { StepAvailability, StepPlan, StepPortfolio, StepPricing, StepVerification } from '@/components/onboarding/steps2';
import { QuickListing } from '@/components/onboarding/QuickListing';
import { api, kv, setKv } from '@/lib/api';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

/** Professional registration (owner PDF, 2026-12-16). Verification is left out for now. */
const SETUP = [
  { key: 'basic', title: 'Basic info', hint: 'Who you are and what you do' },
  { key: 'details', title: 'Your work', hint: 'Services, qualification and how you work' },
  { key: 'profile', title: 'Profile', hint: 'Photo, languages and a few lines about you' },
  { key: 'place', title: 'Location and hours', hint: 'Where you serve and when you are available' },
  { key: 'services', title: 'Prices', hint: 'What you charge for your main services' },
  { key: 'plan', title: 'Go live', hint: 'Choose a plan to appear in search' },
] as const;

export type Section = 'basic' | 'details' | 'profile' | 'place' | 'you' | 'where' | 'services' | 'plan' | 'about' | 'hours' | 'portfolio' | 'verification';
const EDIT_TITLES: Record<Section, string> = {
  basic: 'Basic info', details: 'Your work', profile: 'Photo and about you', place: 'Location and hours',
  you: 'Name, photo and profession', where: 'Location and radius', services: 'Services and prices', plan: 'Plan',
  about: 'Intro, skills and languages', hours: 'Working hours', portfolio: 'Work photos', verification: 'Verification',
};

export default function Onboarding() {
  const { section: s0, edit } = useLocalSearchParams<{ section?: Section; edit?: string }>();
  const isEdit = edit === '1';
  const router = useRouter();
  const qc = useQueryClient();
  const { ready, me, refreshMe, switchMode, requireAuth } = useSession();
  const startIdx = Math.max(0, SETUP.findIndex((x) => x.key === s0));
  const [step, setStep] = useState(isEdit ? 0 : startIdx);
  // New professionals see the intro first; anyone resuming goes straight to their step.
  const [intro, setIntro] = useState(!isEdit && !s0);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = useRef<(() => Promise<boolean>) | null>(null);
  const register = useCallback((fn: (() => Promise<boolean>) | null) => { save.current = fn; }, []);
  const mine = useQuery({ queryKey: ['my-provider'], queryFn: () => api.providers.mine(), enabled: !!me });

  useEffect(() => { if (ready && !me) requireAuth(); }, [ready, me, requireAuth]);

  // Hydrate from the server profile, else from the locally saved draft.
  useEffect(() => {
    if (hydrated || mine.isPending || !me) return;
    (async () => {
      const p = mine.data;
      if (p) {
        setDraft({ displayName: p.displayName, headline: p.headline ?? '', avatarUrl: p.avatarUrl ?? undefined, primaryCategoryId: p.primaryCategoryId ?? undefined, experienceYears: p.experienceYears, bio: p.bio ?? '', qualifications: p.qualifications, languages: p.languages, skills: p.skills,
          gender: (p.details?.gender ?? undefined) as Draft['gender'], currentlyWorking: p.details?.currentlyWorking ?? undefined, qualificationLevel: p.details?.qualificationLevel ?? undefined,
          licenceStatus: p.details?.licenceStatus ?? undefined, licenceNumber: p.details?.licenceNumber ?? '', workSetup: p.details?.workSetup ?? undefined,
          serviceDelivery: (p.details?.serviceDelivery ?? (p.serviceMode === 'REMOTE' ? 'ONLINE' : undefined)) as Draft['serviceDelivery'] });
      } else {
        const raw = await kv('help.onboardDraft');
        if (raw) { try { setDraft({ ...EMPTY_DRAFT, ...(JSON.parse(raw) as Draft) }); } catch { /* ignore */ } }
        else setDraft((d) => ({ ...d, displayName: me.name ?? '', avatarUrl: me.avatarUrl ?? undefined }));
      }
      setHydrated(true);
    })();
  }, [mine.data, mine.isPending, hydrated, me]);

  const patchDraft = useCallback((p: Partial<Draft>) => setDraft((d) => { const n = { ...d, ...p }; setKv('help.onboardDraft', JSON.stringify(n)); return n; }), []);
  const refresh = useCallback(async () => { await qc.invalidateQueries({ queryKey: ['my-provider'] }); await qc.invalidateQueries({ queryKey: ['preview'] }); await refreshMe(); return mine.refetch(); }, [qc, refreshMe, mine]);

  const last = SETUP.length - 1;
  const exit = useCallback(() => Alert.alert('Leave setup?', 'Your progress is saved. Continue any time from your profile.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', onPress: () => router.back() }]), [router]);
  const back = useCallback(() => {
    if (isEdit) return false;
    if (intro) { router.back(); return true; }
    if (step > 0) setStep(step - 1); else exit();
    return true;
  }, [step, isEdit, exit, intro, router]);
  useEffect(() => { if (Platform.OS === 'web') return; const sub = BackHandler.addEventListener('hardwareBackPress', back); return () => sub.remove(); }, [back]);

  const finish = async () => { await setKv('help.onboardDraft', null); await refreshMe(); await switchMode('provider'); };

  const next = async () => {
    setBusy(true);
    try {
      const ok = save.current ? await save.current() : true;
      if (!ok) return;
      if (isEdit) { await qc.invalidateQueries(); router.back(); return; }
      setStep((x) => Math.min(last, x + 1));
    } finally { setBusy(false); }
  };

  if (!me) return <Screen title="Set up profile">{null}</Screen>;
  // New and returning professionals get the one-page work card form; a section edit (from My page) keeps its own editor.
  // The old 6-step flow is still reachable only for the 'plan' step (?section=plan).
  if (!isEdit && s0 !== 'plan') return <QuickListing />;
  if (mine.isError && !mine.data) return <Screen title="Set up profile"><ErrorState error={mine.error} onRetry={() => mine.refetch()} /></Screen>;
  if (!hydrated) return <Screen title="Set up profile"><BrandLoader full={false} /></Screen>;

  const section: Section = isEdit ? (s0 ?? 'you') : SETUP[step]!.key;
  const body = {
    basic: <StepBasic />, details: <StepDetails />, profile: <StepProfile />, place: <StepPlace />,
    you: <StepYou />, where: <StepWhere />, services: <StepPricing />, plan: <StepPlan onDone={finish} onLater={finish} />,
    about: <StepAbout />, hours: <StepAvailability />, portfolio: <StepPortfolio />, verification: <StepVerification />,
  }[section];
  if (intro && !isEdit && step === 0 && !mine.data) {
    return (
      <Ctx.Provider value={{ provider: null, draft, patchDraft, refresh, register, go: setStep }}>
        <Screen title="Become a professional" onBack={() => router.back()} contentStyle={{ padding: 20, paddingBottom: 40 }}>
          <RegisterIntro onStart={() => setIntro(false)} />
        </Screen>
      </Ctx.Provider>
    );
  }
  const noFooter = section === 'plan' || ((section === 'portfolio' || section === 'verification') && isEdit);
  return (
    <Ctx.Provider value={{ provider: mine.data ?? null, draft, patchDraft, refresh, register, go: setStep }}>
      <Screen
        title={isEdit ? EDIT_TITLES[section] : 'Become a professional'} keyboard
        onBack={isEdit ? undefined : () => back()}
        contentStyle={{ padding: 20, gap: 24, paddingBottom: 40 }}
        footer={noFooter ? null : (
          <Button size="lg" title={isEdit ? 'Save' : step === last - 1 ? 'Continue to go live' : 'Continue'} loading={busy} onPress={next} />
        )}
      >
        {!isEdit ? (
          <View style={{ gap: 6 }}>
            <Stepper step={step} total={SETUP.length} title={SETUP[step]!.title} />
            <T v="caption" color={colors.textMuted}>{SETUP[step]!.hint}</T>
          </View>
        ) : null}
        <React.Fragment key={section}>{body}</React.Fragment>
      </Screen>
    </Ctx.Provider>
  );
}
