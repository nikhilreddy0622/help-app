import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Real Cashfree code path with a stubbed network, sandbox URLs.
vi.hoisted(() => {
  process.env.DIGILOCKER = 'cashfree';
  process.env.CASHFREE_ENV = 'sandbox';
  process.env.CASHFREE_CLIENT_ID = 'test-id';
  process.env.CASHFREE_CLIENT_SECRET = 'test-secret';
});

import { digilockerAadhaar, digilockerStatus, startDigilocker } from '../src/integrations/digilocker';

const calls: { url: string; method: string; headers: Record<string, string>; body: any }[] = [];
let doc: Record<string, unknown> = {};
beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, method: init?.method ?? 'GET', headers: init?.headers as Record<string, string>, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (u.endsWith('/verification/digilocker') && init?.method === 'POST') return new Response(JSON.stringify({ verification_id: 'hc_1', reference_id: 1, url: 'https://verification-test.cashfree.com/dgl/abc', status: 'PENDING' }), { status: 200 });
    if (u.includes('/digilocker/document/AADHAAR')) return new Response(JSON.stringify(doc), { status: 200 });
    if (u.includes('/verification/digilocker?')) return new Response(JSON.stringify({ status: 'AUTHENTICATED' }), { status: 200 });
    return new Response('{}', { status: 404 });
  });
});
afterAll(() => vi.unstubAllGlobals());

describe('Cashfree DigiLocker calls', () => {
  it('creates an Aadhaar consent link with our keys and return page', async () => {
    const r = await startDigilocker('hc_1', 'https://api.example/api/v1/providers/id-check/return?ref=hc_1', { apiBase: 'x', mockName: 'x' });
    expect(r.url).toContain('cashfree.com');
    const c = calls[0]!;
    expect(c.url).toBe('https://sandbox.cashfree.com/verification/digilocker');
    expect(c.headers['x-client-id']).toBe('test-id');
    expect(c.body).toMatchObject({ verification_id: 'hc_1', document_requested: ['AADHAAR'], user_flow: 'signup' });
    expect(c.body.redirect_url).toMatch(/^https:/);
  });
  it('reads the status and the masked Aadhaar', async () => {
    expect(await digilockerStatus('hc_1')).toBe('AUTHENTICATED');
    doc = { status: 'SUCCESS', name: 'RAMESH KOTHA', uid: 'xxxxxxxx5678', dob: '01-01-1990', photo_link: 'base64…' };
    expect(await digilockerAadhaar('hc_1')).toEqual({ ok: true, name: 'RAMESH KOTHA', last4: '5678' });
  });
  it('reports a DigiLocker account without Aadhaar', async () => {
    doc = { status: 'AADHAAR_NOT_LINKED' };
    expect(await digilockerAadhaar('hc_1')).toEqual({ ok: false, reason: 'AADHAAR_NOT_LINKED' });
  });
});
