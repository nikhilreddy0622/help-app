import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { areaFrame, pickerFrame } from '../../../apps/web/src/lib/mapFrames';
import { scriptSafe } from '../../../apps/web/src/lib/scriptSafe';
import { securityHeaders } from '../../../apps/web/src/lib/security.server';

/** The website has no test runner of its own; these are plain functions, so they are checked here. */
const hash = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
const inline = (html: string) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);

describe('website', () => {
  it('profile text cannot close the script tag it is embedded in', () => {
    const data = { bio: '</script><script>alert(1)</script><!--', sep: '\u2028' };
    const out = scriptSafe(JSON.stringify(data));
    expect(out).not.toContain('<');
    expect(out).not.toContain('\u2028');
    expect(JSON.parse(out)).toEqual(data);
  });

  it('allows this page\'s own scripts and both maps by hash, and nothing else inline', () => {
    const state = 'window.__APP_STATE__={"a":1}';
    const csp = securityHeaders(`<html><script>${state}</script></html>`, 'https://api.example.test/api/v1')['Content-Security-Policy']!;
    const scripts = csp.split('; ').find((d) => d.startsWith('script-src'))!;
    for (const s of [state, ...inline(pickerFrame({ lat: 1, lng: 2 }, 5)), ...inline(areaFrame(3, 4))]) expect(scripts).toContain(hash(s));
    expect(scripts).not.toContain('unsafe-inline');
    expect(scripts).not.toContain('unsafe-eval');
    expect(csp).toContain('https://api.example.test');
    for (const d of ["object-src 'none'", "frame-ancestors 'self'", "base-uri 'self'"]) expect(csp).toContain(d);
  });

  it('map values stay data', () => {
    const html = areaFrame('"><script>alert(1)</script>' as unknown as number, 1);
    expect(inline(html)).toHaveLength(1);
  });
});
