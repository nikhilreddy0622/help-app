import { createHash } from 'node:crypto';
import { API_URL } from './env';
import { AREA_SCRIPT, PICKER_SCRIPT } from './mapFrames';

const sha = (s: string) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
const FRAMES = [sha(PICKER_SCRIPT), sha(AREA_SCRIPT)];
const originOf = (u?: string) => { try { return u ? new URL(u).origin : null; } catch { return null; } };

/** Security headers for one finished page. Inline scripts run only if they are in this exact page (allowed by hash). */
export function securityHeaders(page: string, apiUrl?: string): Record<string, string> {
  const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => sha(m[1]!));
  const api = [...new Set([originOf(apiUrl), originOf(API_URL)])].filter(Boolean).join(' ');
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${[...new Set([...inline, ...FRAMES])].join(' ')} https://unpkg.com/leaflet@1.9.4/ https://checkout.razorpay.com https://accounts.google.com/gsi/client`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com/leaflet@1.9.4/ https://accounts.google.com/gsi/style",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:" + (api.includes('http://') ? ` ${api}` : ''), // profile photos may come from any https host
    `media-src 'self' blob: https:`,
    `connect-src 'self' ${api} https://api.cloudinary.com https://api.razorpay.com https://lumberjack.razorpay.com https://accounts.google.com/gsi/`,
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com/gsi/",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com",
    "frame-ancestors 'self'",
  ].join('; ');
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
  };
}
