import { describe, expect, it } from 'vitest';
import { directCategory, matchCategories, nameMatches } from './search';

const cats = [
  { id: 'g1', name: 'Home Services', slug: 'home-services', parentId: null },
  { id: 's1', name: 'Electrician', slug: 'electrician', parentId: 'g1', keywords: ['electrician', 'electrical repair'], subgroup: 'Electrical' },
  { id: 's2', name: 'Plumber', slug: 'plumber', parentId: 'g1', keywords: ['plumbing'] },
  { id: 's3', name: 'AC repair and servicing', slug: 'ac-repair', parentId: 'g1', keywords: ['ac service'] },
  { id: 'g2', name: 'Health & Wellness', slug: 'health', parentId: null },
  { id: 's4', name: 'Physiotherapist', slug: 'physio', parentId: 'g2', keywords: ['physiotherapy', 'physio'] },
  { id: 's5', name: 'Home tutor', slug: 'home-tutor', parentId: 'g3', keywords: ['tuition'] },
];

describe('search matching', () => {
  it('opens a service named exactly, ignoring case and plurals', () => {
    expect(directCategory(cats, 'electrician')?.id).toBe('s1');
    expect(directCategory(cats, 'Plumbers')?.id).toBe('s2');
    expect(directCategory(cats, 'physio')?.id).toBe('s4');
    expect(directCategory(cats, 'tutor')?.id).toBe('s5');
  });
  it('opens a group named exactly', () => {
    expect(directCategory(cats, 'health & wellness')?.id).toBe('g2');
  });
  it('runs a normal search for names and unknown words', () => {
    expect(directCategory(cats, 'Ravi Kumar')).toBeNull();
    expect(directCategory(cats, 'home')).toBeNull(); // ambiguous: Home Services vs Home tutor
    expect(directCategory(cats, 'e')).toBeNull();
  });
  it('lists partial matches as suggestions', () => {
    expect(matchCategories(cats, 'elec').map((m) => m.item.id)).toEqual(['s1']);
    expect(matchCategories(cats, 'home').map((m) => m.item.id)).toContain('g1');
  });
  it('matches names by word starts', () => {
    expect(nameMatches('Anita Khan', 'ani')).toBe(true);
    expect(nameMatches('Anita Khan', 'anita kh')).toBe(true);
    expect(nameMatches('Anita Khan', 'nita')).toBe(false);
  });
});

import { workSince } from './identity';
describe('identity line', () => {
  it('reads like a signboard', () => {
    const now = new Date('2026-12-14');
    expect(workSince('Electrician', 14, now)).toBe('Electrician since 2012');
    expect(workSince('Tutor', 0, now)).toBe('Tutor');
    expect(workSince('Tutor', null, now)).toBe('Tutor');
  });
});
