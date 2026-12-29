import { z } from 'zod';

/**
 * Validated configuration. Integration keys are optional so the API runs
 * locally before credentials exist; each integration reports "not configured"
 * clearly instead of failing silently. Production requires the critical ones.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1).default('postgresql://help:help@localhost:5432/help'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174'),
  PUBLIC_WEB_URL: z.string().default('http://localhost:5173'),
  ADMIN_WEB_URL: z.string().default('http://localhost:5174'),
  JWT_ACCESS_SECRET: z.string().min(32).default('dev-access-secret-change-me-0000000000'),
  JWT_REFRESH_SECRET: z.string().min(32).default('dev-refresh-secret-change-me-000000000'),
  /** Optional key for encrypting private fields (licence number, Apple token). Falls back to JWT_REFRESH_SECRET. */
  DATA_ENCRYPTION_KEY: z.string().min(32).optional().or(z.literal('').transform(() => undefined)),
  ACCESS_TOKEN_TTL_SEC: z.coerce.number().default(15 * 60),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(60),
  GOOGLE_CLIENT_IDS: z.string().default(''),
  /** Optional: only if 'Enhanced push security' is turned on in Expo. */
  EXPO_ACCESS_TOKEN: z.string().optional(),
  /** Sign in with Apple: comma-separated audiences (the iOS bundle id). */
  APPLE_CLIENT_IDS: z.string().default('com.helpbharath.app'),
  /** Optional, for revoking Apple sign-in on account deletion: Team ID, Key ID and the .p8 key (base64). */
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_KEY_ID: z.string().optional(),
  APPLE_PRIVATE_KEY_B64: z.string().optional(),
  OTP_PROVIDER: z.enum(['console', 'msg91', 'firebase']).default('console'),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),
  /** WhatsApp sign-in codes via MSG91, tried before SMS. Off until the WhatsApp number and template are approved. */
  WHATSAPP_OTP: z.enum(['off', 'msg91']).default('off'),
  /** The WhatsApp Business number connected in MSG91, digits with country code (e.g. 919876543210). */
  MSG91_WA_NUMBER: z.string().optional(),
  /** Approved WhatsApp authentication template name, its language code and (if MSG91 shows one) namespace. */
  MSG91_WA_TEMPLATE: z.string().optional(),
  MSG91_WA_LANG: z.string().default('en'),
  /** WhatsApp alerts (new enquiry, reply, plan updates). Off until the three alert templates are approved. */
  WHATSAPP_ALERTS: z.enum(['off', 'msg91']).default('off'),
  MSG91_WA_NAMESPACE: z.string().optional(),
  /** DigiLocker ID check. off = hidden; mock = local fake DigiLocker page (never in production); cashfree = real. */
  DIGILOCKER: z.enum(['off', 'mock', 'cashfree']).default('off'),
  /** Cashfree Secure ID keys (not payment keys). sandbox or production must match the keys. */
  CASHFREE_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  CASHFREE_CLIENT_ID: z.string().optional(),
  CASHFREE_CLIENT_SECRET: z.string().optional(),
  /** 'demo' = plans activate instantly without Razorpay (owner decision 2026-12-17, until GST/Razorpay go-live). */
  PAYMENTS_MODE: z.enum(['razorpay', 'demo']).default('razorpay'),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SUBSCRIPTION_GRACE_DAYS: z.coerce.number().default(3),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('help <no-reply@example.com>'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  FCM_SERVICE_ACCOUNT_B64: z.string().optional(),
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  // App Store / Play review login: this one email signs in with this fixed 6-digit code and no email is sent.
  // Both must be set to turn it on. Use a demo-only address; never a real user's email.
  REVIEW_LOGIN_EMAIL: z.string().email().optional(),
  REVIEW_LOGIN_CODE: z.string().regex(/^\d{6}$/).optional(),
  RUN_JOBS: z.enum(["true", "false", "1", "0"]).default("true").transform((v) => v === "true" || v === "1"),
  // Cross-instance realtime via Postgres LISTEN/NOTIFY. Only needed with 2+ API instances; it holds a
  // database connection open forever, which stops Neon from sleeping. Off for a single instance.
  REALTIME_FANOUT: z.enum(["true", "false", "1", "0"]).default("false").transform((v) => v === "true" || v === "1"),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production') {
    // Hard requirements: real session secrets and a real mail server (email OTP must never be silently unsafe).
    const required: (keyof Env)[] = ['SMTP_HOST'];
    const missing: string[] = required.filter((k) => !env[k]);
    if (env.JWT_ACCESS_SECRET.startsWith('dev-') || env.JWT_REFRESH_SECRET.startsWith('dev-')) missing.push('JWT_*_SECRET');
    if (missing.length) {
      console.error('Missing production configuration:', missing.join(', '));
      process.exit(1);
    }
    // Soft requirements: fine to launch without these, but each is a real gap until it's set.
    const warnings: string[] = [];
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) warnings.push('Razorpay is not configured — provider subscriptions/payments are disabled until RAZORPAY_* is set.');
    if (env.OTP_PROVIDER === 'console') warnings.push('OTP_PROVIDER=console in production — phone-OTP codes are only written to these server logs (no SMS is sent). Set MSG91/Firebase before relying on phone sign-in for real users. Email OTP is unaffected (it always uses SMTP).');
    if (env.WHATSAPP_OTP === 'msg91' && (!env.MSG91_AUTH_KEY || !env.MSG91_WA_NUMBER || !env.MSG91_WA_TEMPLATE)) warnings.push('WHATSAPP_OTP=msg91 but MSG91_AUTH_KEY, MSG91_WA_NUMBER or MSG91_WA_TEMPLATE is missing — sign-in codes go by SMS only.');
    if (env.WHATSAPP_ALERTS === 'msg91' && (!env.MSG91_AUTH_KEY || !env.MSG91_WA_NUMBER)) warnings.push('WHATSAPP_ALERTS=msg91 but MSG91_AUTH_KEY or MSG91_WA_NUMBER is missing — no WhatsApp alerts are sent.');
    if (env.DIGILOCKER === 'mock') warnings.push('DIGILOCKER=mock is ignored in production — the ID check stays hidden. Use off or cashfree.');
    if (env.DIGILOCKER === 'cashfree' && (!env.CASHFREE_CLIENT_ID || !env.CASHFREE_CLIENT_SECRET)) warnings.push('DIGILOCKER=cashfree but CASHFREE_CLIENT_ID or CASHFREE_CLIENT_SECRET is missing — the ID check stays hidden.');
    if (warnings.length) warnings.forEach((w) => console.warn(`[startup] ${w}`));
  }
  return env;
}

export const env = load();
export const isProd = env.NODE_ENV === 'production';
export const appleClientIds = env.APPLE_CLIENT_IDS.split(',').map((s) => s.trim()).filter(Boolean);
export const googleClientIds = env.GOOGLE_CLIENT_IDS.split(',').map((s) => s.trim()).filter(Boolean);
