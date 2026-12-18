import { describe, expect, it } from 'vitest';
import { formatHelpId, newHelpId, parseHelpId, stateCodeFromPin, workSince } from './identity';

describe('help ID', () => {
  it('formats, parses and generates', () => {
    expect(formatHelpId('81855133')).toBe('IN 8185 5133');
    expect(formatHelpId('81855133', 'AP')).toBe('AP 8185 5133');
    expect(formatHelpId(null, 'KA')).toBe('KA •••• ••••');
    expect(parseHelpId('AP 8185 5133')).toBe('81855133');
    expect(stateCodeFromPin('523001')).toBe('AP');
    expect(stateCodeFromPin('560034')).toBe('KA');
    expect(stateCodeFromPin('500081')).toBe('TG');
    expect(stateCodeFromPin('110001')).toBe('DL');
    expect(stateCodeFromPin('12')).toBeNull();
    expect(parseHelpId('HLP 8185 5133')).toBe('81855133');
    expect(parseHelpId('hlp-8185-5133')).toBe('81855133');
    expect(parseHelpId('8185 5133')).toBe('81855133');
    expect(parseHelpId('plumber')).toBeNull();
    expect(parseHelpId('01855133')).toBeNull();
    expect(newHelpId(() => 0)).toBe('10000000');
    expect(newHelpId(() => 0.999999999)).toMatch(/^[1-9]\d{7}$/);
  });
});

describe('workSince', () => {
  it('adds the start year', () => {
    expect(workSince('Plumber', 10, new Date('2026-12-17'))).toBe('Plumber since 2016');
    expect(workSince('Farmer', 0)).toBe('Farmer');
  });
});

import { shortWork } from './identity';
describe('shortWork', () => {
  it('drops "Services" and long second halves', () => {
    expect(shortWork('Crop Farming & Cultivation Services')).toBe('Crop Farming');
    expect(shortWork('Plumbing & Water Repair Services')).toBe('Plumbing & Water Repair');
    expect(shortWork('Electrician')).toBe('Electrician');
  });
});
