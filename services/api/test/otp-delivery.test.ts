import { describe, expect, it } from 'vitest';
import { deliveryOrder, msg91Accepted, whatsappOtpBody } from '../src/modules/auth/otp-delivery';

describe('phone OTP delivery order', () => {
  it('tries WhatsApp first, then SMS, when both are set up', () => {
    expect(deliveryOrder(undefined, { whatsappReady: true, smsReady: true })).toEqual(['whatsapp', 'sms']);
  });
  it('"send by SMS instead" skips WhatsApp', () => {
    expect(deliveryOrder('sms', { whatsappReady: true, smsReady: true })).toEqual(['sms']);
  });
  it('uses SMS only while WhatsApp is not set up', () => {
    expect(deliveryOrder(undefined, { whatsappReady: false, smsReady: true })).toEqual(['sms']);
  });
  it('uses WhatsApp alone when SMS is not set up', () => {
    expect(deliveryOrder('whatsapp', { whatsappReady: true, smsReady: false })).toEqual(['whatsapp']);
  });
  it('returns nothing when no channel is set up', () => {
    expect(deliveryOrder(undefined, { whatsappReady: false, smsReady: false })).toEqual([]);
  });
});

describe('WhatsApp OTP message', () => {
  const body = whatsappOtpBody('+919876543210', '123456', { integratedNumber: '919000000001', templateName: 'help_login_code', language: 'en' });
  it('puts the code in the body and the copy-code button', () => {
    const c = body.payload.template.to_and_components[0]!;
    expect(c.to).toEqual(['919876543210']);
    expect(c.components.body_1?.value).toBe('123456');
    expect(c.components.button_1?.value).toBe('123456');
  });
  it('sends from the connected number with the approved template', () => {
    expect(body.integrated_number).toBe('919000000001');
    expect(body.payload.template.name).toBe('help_login_code');
    expect(body.payload.template.language).toEqual({ code: 'en', policy: 'deterministic' });
    expect('namespace' in body.payload.template).toBe(false);
  });
});

describe('MSG91 response check', () => {
  it('accepts a success answer', () => expect(msg91Accepted(true, { status: 'success', hasError: false })).toBe(true));
  it('rejects an HTTP error', () => expect(msg91Accepted(false, null)).toBe(false));
  it('rejects an error hidden inside a 200', () => {
    expect(msg91Accepted(true, { hasError: true })).toBe(false);
    expect(msg91Accepted(true, { status: 'fail' })).toBe(false);
    expect(msg91Accepted(true, { type: 'error' })).toBe(false);
  });
});
