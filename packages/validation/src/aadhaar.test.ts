import { describe, expect, it } from 'vitest';
import { QuickListingSchema, isValidAadhaar } from './index';

describe('isValidAadhaar', () => {
  it('accepts a checksum-valid number, with or without spaces', () => {
    expect(isValidAadhaar('234123412346')).toBe(true);
    expect(isValidAadhaar('2341 2341 2346')).toBe(true);
  });
  it('rejects typos, wrong length and numbers starting 0/1', () => {
    expect(isValidAadhaar('234123412345')).toBe(false);
    expect(isValidAadhaar('23412341234')).toBe(false);
    expect(isValidAadhaar('123412341234')).toBe(false);
  });
});

describe('QuickListingSchema', () => {
  it('strips spaces from Aadhaar', () => {
    const r = QuickListingSchema.parse({
      displayName: 'Ravi Kumar', avatarUrl: 'https://example.com/a.jpg', primaryCategoryId: 'cat_1', experienceYears: 5,
      serviceDelivery: 'BOTH', city: 'Hyderabad', pinCode: '500084', lat: 17.46, lng: 78.36, aadhaar: '2341 2341 2346',
    });
    expect(r.aadhaar).toBe('234123412346');
  });
});
