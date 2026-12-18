import type { MyProvider } from '@help/api-client';
import { StepBasics, StepLocation, StepProfession } from './StepsA';
import { StepPreview } from './StepPreview';

/** Owner 2026-12-18: registration is the simple sample form (photo, name, profession, skills, about, location). Prices, hours,
 *  work photos are optional and edited later; there is no verification step. */
export const STEPS = [
  { id: 'basics', title: 'Basics', desc: 'Name, photo and about you', Comp: StepBasics },
  { id: 'profession', title: 'Profession and skills', desc: 'What you do', Comp: StepProfession },
  { id: 'location', title: 'Location and radius', desc: 'Where you work', Comp: StepLocation },
  { id: 'preview', title: 'Preview and plan', desc: 'Go live', Comp: StepPreview },
] as const;

export function StepRenderer({ index, mine, done, cta }: { index: number; mine: MyProvider | null; done: () => void; cta?: string }) {
  const s = STEPS[index];
  if (!s) return null;
  return <s.Comp key={s.id} mine={mine} done={done} cta={cta} />;
}
