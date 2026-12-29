/**
 * API contract: every request body/query is validated with these schemas on
 * the server and reused by clients for form validation.
 */
import { z } from 'zod';
import { PRESENCE_STATUSES, STATUS_MESSAGE_MAX, SUBSCRIPTION_STATUSES } from '@help/domain';

// ---------- primitives ----------
export const id = z.string().min(1).max(64);
export const indianPhone = z.string().regex(/^\+91[6-9]\d{9}$/, 'Use +91 followed by a 10-digit mobile number');
// Aadhaar: 12 digits, first not 0/1, valid Verhoeff check digit (UIDAI format check only, not identity verification).
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export function isValidAadhaar(raw: string): boolean {
  const n = raw.replace(/\s/g, '');
  if (!/^[2-9]\d{11}$/.test(n)) return false;
  let c = 0;
  n.split('').reverse().forEach((d, i) => { c = VD[c]![VP[i % 8]![Number(d)]!]!; });
  return c === 0;
}
export const aadhaarNumber = z.string().transform((s) => s.replace(/\s/g, '')).refine(isValidAadhaar, 'Enter a valid 12-digit Aadhaar number');
export const pinCode = z.string().regex(/^[1-9]\d{5}$/, 'Invalid PIN code');
export const lat = z.coerce.number().min(-90).max(90);
export const lng = z.coerce.number().min(-180).max(180);
export const cursorQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const PresenceStatusSchema = z.enum(PRESENCE_STATUSES);
export const SubscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export const PriceUnit = z.enum(['HOURLY', 'PER_VISIT', 'FIXED', 'STARTING_AT', 'PER_DAY', 'PER_SESSION']);
export const ServiceMode = z.enum(['ONSITE', 'REMOTE', 'BOTH']);
export const VerificationType = z.enum(['MOBILE', 'IDENTITY', 'QUALIFICATION']);
/** A web link. Plain .url() also accepts javascript: and data: links, which run code when someone clicks them. */
const webUrl = (message = 'Enter a full link starting with https://') =>
  z.string().trim().max(2000).url(message).refine((u) => /^https?:\/\//i.test(u), message);

export const ReportTargetType = z.enum(['PROVIDER', 'USER', 'REVIEW', 'MESSAGE', 'CONVERSATION']);
export const Platform = z.enum(['web', 'android', 'ios', 'admin']);

// ---------- auth ----------
/** `via: 'sms'` is the user's "send by SMS instead"; otherwise the server tries WhatsApp first when it is set up. */
export const OtpRequestSchema = z.object({ phone: indianPhone, via: z.enum(['whatsapp', 'sms']).optional() });
export const OtpVerifySchema = z.object({
  phone: indianPhone,
  code: z.string().regex(/^\d{6}$/),
  deviceName: z.string().max(80).optional(),
  platform: Platform.default('web'),
});
export const GoogleLoginSchema = z.object({
  idToken: z.string().min(20),
  deviceName: z.string().max(80).optional(),
  platform: Platform.default('web'),
});
export const AppleLoginSchema = z.object({
  identityToken: z.string().min(20).max(4000),
  authorizationCode: z.string().max(1000).optional(),
  /** Apple sends the name only on the very first sign-in, to the device, not in the token. */
  name: z.string().trim().max(80).optional(),
  deviceName: z.string().max(80).optional(),
  platform: Platform.default('ios'),
});
export const EmailOtpRequestSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
export const EmailOtpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  code: z.string().regex(/^\d{6}$/),
  deviceName: z.string().max(80).optional(),
  platform: Platform.default('web'),
});
export const LinkEmailSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), code: z.string().regex(/^\d{6}$/) });
export const AdminForgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
const strongPassword = z.string().min(10).max(128).regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
export const AdminResetSchema = z.object({ token: z.string().min(20), password: strongPassword });
export const AdminChangePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: strongPassword });
export const RefreshSchema = z.object({ refreshToken: z.string().min(20) });
export const LinkPhoneSchema = z.object({ phone: indianPhone, code: z.string().regex(/^\d{6}$/) });
export const LinkGoogleSchema = z.object({ idToken: z.string().min(20) });

// ---------- users ----------
export const UpdateMeSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().email().optional(),
  avatarUrl: webUrl().optional(),
  preferredLanguage: z.string().min(2).max(10).optional(),
  city: z.string().max(80).optional(),
  lat: lat.optional(),
  lng: lng.optional(),
  timezone: z.string().max(64).optional(),
});
export const PushTokenSchema = z.object({ token: z.string().min(10), platform: Platform });

// ---------- provider profile / onboarding ----------
export const Gender = z.enum(['MALE', 'FEMALE', 'OTHER']);
export const QualificationLevel = z.enum(['EXPERIENCE', 'SCHOOL', 'ITI_DIPLOMA', 'GRADUATE', 'POSTGRADUATE', 'MEDICAL_NURSING', 'OTHER']);
export const LicenceStatus = z.enum(['YES', 'NO', 'APPLIED', 'NOT_APPLICABLE']);
export const WorkSetup = z.enum(['CLINIC_HOSPITAL', 'SHOP_WORKSHOP', 'COMPANY_EMPLOYEE', 'INDEPENDENT']);
export const ServiceDelivery = z.enum(['CUSTOMER_LOCATION', 'WORKPLACE', 'ONLINE', 'BOTH']);
export const ProviderBasicsSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  headline: z.string().trim().min(3).max(100),
  primaryCategoryId: id,
  experienceYears: z.number().int().min(0).max(70),
  bio: z.string().trim().max(2000).optional(),
  languages: z.array(z.string().min(2).max(20)).max(10).default([]),
  qualifications: z.array(z.string().max(120)).max(20).default([]),
  avatarUrl: webUrl().optional(),
  coverUrl: webUrl().optional(),
  // Registration details (private).
  gender: Gender.optional(),
  currentlyWorking: z.boolean().optional(),
  qualificationLevel: QualificationLevel.optional(),
  licenceStatus: LicenceStatus.optional(),
  licenceNumber: z.string().trim().max(60).optional(),
  workSetup: WorkSetup.optional(),
  serviceDelivery: ServiceDelivery.optional(),
});
export const ProviderSkillsSchema = z.object({ skills: z.array(z.string().trim().min(2).max(40)).max(30) });
export const ProviderLocationSchema = z.object({
  city: z.string().trim().min(2).max(80),
  pinCode,
  locality: z.string().trim().max(120).optional(),
  lat,
  lng,
  serviceRadiusKm: z.number().min(1).max(100),
  serviceMode: ServiceMode,
  areasServed: z.array(z.string().max(80)).max(30).default([]),
  /** Where they offer their work: around their area, across chosen states, or all of India. */
  workScope: z.enum(['LOCAL', 'STATE', 'COUNTRY']).optional(),
  workStates: z.array(z.string().regex(/^[A-Z]{2}$/)).max(36).optional(),
});
/** One-page listing (owner 2026-12-17): everything needed to be found, in one request. */
export const QuickListingSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  avatarUrl: webUrl(),
  primaryCategoryId: id,
  /** What they typed when their work wasn't in the list ("Others"). */
  workTitle: z.string().trim().min(2).max(100).optional(),
  experienceYears: z.number().int().min(0).max(70),
  /** Owner 2026-12-18: registration is the simple sample form; how they work is set later on My page. */
  serviceDelivery: ServiceDelivery.default('BOTH'),
  city: z.string().trim().min(2).max(80),
  pinCode,
  locality: z.string().trim().max(120).optional(),
  lat,
  lng,
  /** Optional (owner 2026-12-18: no verification steps at sign-up). */
  aadhaar: aadhaarNumber.optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  /** Email to show on the profile (revealed only to signed-in users). Empty clears it. */
  contactEmail: z.union([z.string().trim().toLowerCase().email('Enter a valid email').max(120), z.literal('')]).optional(),
  bio: z.string().trim().max(200).optional(),
  /** Where they offer their work: around their area, across chosen states, or all of India. */
  workScope: z.enum(['LOCAL', 'STATE', 'COUNTRY']).optional(),
  workStates: z.array(z.string().regex(/^[A-Z]{2}$/)).max(36).optional(),
  licenceNumber: z.string().trim().min(3).max(60).optional(),
  languages: z.array(z.string().min(2).max(20)).max(10).default([]),
});
export const ServiceOfferingSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().max(1000).optional(),
  categoryId: id.optional(),
  priceUnit: PriceUnit,
  pricePaise: z.number().int().min(0).max(100_000_000),
  negotiable: z.boolean().default(false),
  durationMinutes: z.number().int().min(5).max(24 * 60).optional(),
});
export const AvailabilityRuleSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(1440),
}).refine((r) => r.endMinute > r.startMinute, 'endMinute must be after startMinute');
export const AvailabilitySchema = z.object({
  timezone: z.string().default('Asia/Kolkata'),
  appointmentOnly: z.boolean().default(false),
  rules: z.array(AvailabilityRuleSchema).max(50),
});
export const AvailabilityExceptionSchema = z.object({
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  reason: z.string().max(120).optional(),
}).refine((e) => e.endsAt > e.startsAt, 'endsAt must be after startsAt');
export const AvailableTodaySchema = z.object({ available: z.boolean() });
export const PortfolioItemSchema = z.object({
  kind: z.enum(['IMAGE', 'VIDEO', 'LINK', 'CERTIFICATE']),
  url: webUrl(),
  title: z.string().max(120).optional(),
  description: z.string().max(1000).optional(),
});

// ---------- credentials (certificates, medals/awards, achievements) ----------
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month and year');
const thisMonth = () => { const d = new Date(); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
export const CredentialSchema = z.object({
  kind: z.enum(['CERTIFICATE', 'MEDAL', 'ACHIEVEMENT']),
  title: z.string().trim().min(2, 'Add a title').max(120),
  issuer: optText(120),
  issuedOn: yearMonth.optional(),
  expiresOn: yearMonth.optional(),
  credentialId: optText(80),
  credentialUrl: webUrl('Enter a full link starting with https://').optional().or(z.literal('').transform(() => undefined)),
  description: optText(600),
  mediaUrl: webUrl().optional(),
}).superRefine((v, ctx) => {
  if (v.issuedOn && v.issuedOn > thisMonth()) ctx.addIssue({ code: 'custom', path: ['issuedOn'], message: 'Date cannot be in the future' });
  if (v.expiresOn && v.kind !== 'CERTIFICATE') ctx.addIssue({ code: 'custom', path: ['expiresOn'], message: 'Only certificates can expire' });
  if (v.expiresOn && v.issuedOn && v.expiresOn < v.issuedOn) ctx.addIssue({ code: 'custom', path: ['expiresOn'], message: 'Expiry must be after the issue date' });
});

// ---------- discovery ----------
export const DiscoverySearchSchema = cursorQuery.extend({
  q: z.string().trim().max(100).optional(),
  categoryId: id.optional(),
  lat,
  lng,
  radiusKm: z.coerce.number().min(0.5).max(100).default(10),
  /** The searcher's PIN when known, so state-wide professionals can be matched. */
  pin: z.string().regex(/^[1-9]\d{5}$/).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  minExperience: z.coerce.number().int().min(0).optional(),
  maxPricePaise: z.coerce.number().int().min(0).optional(),
  availableNow: z.coerce.boolean().optional(),
  verifiedOnly: z.coerce.boolean().optional(),
  language: z.string().max(20).optional(),
  serviceMode: ServiceMode.optional(),
  sort: z.enum(['relevance', 'distance', 'rating', 'price', 'liked']).default('relevance'),
});

// ---------- subscriptions ----------
export const CreateSubscriptionSchema = z.object({ planId: id });
export const VerifySubscriptionSchema = z.object({
  razorpay_payment_id: z.string().min(5),
  razorpay_subscription_id: z.string().min(5),
  razorpay_signature: z.string().min(10),
});
export const PlanSchema = z.object({
  code: z.string().regex(/^[A-Z0-9_]{2,40}$/),
  name: z.string().min(2).max(80),
  interval: z.enum(['MONTHLY', 'YEARLY']),
  pricePaise: z.number().int().min(100),
  features: z.array(z.string().max(120)).max(20),
  isActive: z.boolean().default(true),
});

// ---------- provider presence & contact (directory model) ----------
export const SetStatusSchema = z.object({
  status: PresenceStatusSchema,
  message: z.string().trim().max(STATUS_MESSAGE_MAX).nullable().optional(),
  /** When BUSY/AWAY ends (auto-returns to AVAILABLE). Must be in the future; max 90 days. */
  until: z.coerce.date().nullable().optional(),
}).refine((v) => !v.until || (v.until.getTime() > Date.now() && v.until.getTime() < Date.now() + 90 * 86_400_000), 'until must be within the next 90 days');
export const VisibilitySchema = z.object({ visible: z.boolean() });
export const ContactSettingsSchema = z.object({
  showPhone: z.boolean(),
  autoReplyEnabled: z.boolean(),
  /** Custom auto-reply; null = use status message / default text. */
  autoReplyText: z.string().trim().max(300).nullable(),
});
export const QuickRepliesSchema = z.object({ replies: z.array(z.string().trim().min(1).max(300)).max(10) });

// ---------- conversations ----------
export const StartConversationSchema = z.object({ providerId: id, message: z.string().trim().min(1).max(2000) });
export const SendMessageSchema = z.object({ body: z.string().trim().min(1).max(2000) });

// ---------- reviews / reports ----------
const star = z.number().int().min(1).max(5);
export const CreateReviewSchema = z.object({
  providerId: id,
  overall: star,
  quality: star,
  behaviour: star,
  punctuality: star,
  value: star,
  communication: star,
  comment: z.string().trim().max(2000).optional(),
});
export const ReviewReplySchema = z.object({ reply: z.string().trim().min(1).max(1000) });
export const CreateReportSchema = z.object({
  targetType: ReportTargetType,
  targetId: id,
  reason: z.enum(['FAKE_PROFILE', 'FRAUD', 'ABUSE', 'SAFETY', 'SPAM', 'OTHER']),
  details: z.string().max(2000).optional(),
});

// ---------- notifications ----------
export const NotificationCategorySchema = z.enum(['STATUS', 'MESSAGES', 'REVIEWS', 'PAYMENTS', 'ACCOUNT', 'PROMOTIONS', 'LIVE_REQUESTS']);
const channelPref = z.object({ push: z.boolean(), email: z.boolean(), whatsapp: z.boolean().optional() });
export const NotificationPreferencesSchema = z.object({
  channels: z.object({
    STATUS: channelPref, MESSAGES: channelPref, REVIEWS: channelPref,
    PAYMENTS: channelPref, ACCOUNT: channelPref, PROMOTIONS: channelPref,
    // Optional for backward compatibility with clients that predate live requests; the server default fills it.
    LIVE_REQUESTS: channelPref.optional(),
  }),
  quietHours: z.object({
    enabled: z.boolean(),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(0).max(1439),
    timezone: z.string().max(64),
  }),
});
export const NotificationListQuery = cursorQuery.extend({
  category: NotificationCategorySchema.optional(),
  unreadOnly: z.coerce.boolean().optional(),
});

// ---------- media ----------
export const UploadSignSchema = z.object({
  purpose: z.enum(['AVATAR', 'COVER', 'PORTFOLIO', 'VERIFICATION', 'ENQUIRY', 'SUPPORT', 'AUDIO']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'application/pdf', 'audio/mp4', 'audio/mpeg', 'audio/webm', 'audio/aac']),
});

// ---------- verification ----------
export const SubmitVerificationSchema = z.object({
  type: z.enum(['IDENTITY', 'QUALIFICATION']),
  documentUrl: webUrl(),
  label: z.string().max(120).optional(),
});

// ---------- support (in-app help desk) ----------
export const SupportCategory = z.enum(['CONTACT', 'PAYMENT', 'ACCOUNT', 'PROFILE', 'SAFETY', 'OTHER']);
export const CreateTicketSchema = z.object({
  category: SupportCategory,
  subject: z.string().trim().min(4).max(120),
  message: z.string().trim().min(10).max(4000),
  providerId: id.optional(),
  attachments: z.array(webUrl()).max(4).default([]),
});
export const TicketMessageSchema = z.object({ body: z.string().trim().min(1).max(4000), attachments: z.array(webUrl()).max(4).default([]) });
export const TicketStatusSchema = z.object({ status: z.enum(['OPEN', 'WAITING_ON_USER', 'RESOLVED', 'CLOSED']) });

// ---------- admin ----------
export const AdminCodeSchema = z.object({ challengeId: z.string().min(1).max(60), code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') });
export const AdminRole = z.enum(['SUPER_ADMIN', 'OPERATIONS', 'SUPPORT', 'FINANCE', 'MODERATOR']);
export const CategorySchema = z.object({
  name: z.string().min(2).max(60),
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
  icon: z.string().max(40).optional(),
  /** null = a main sector. */
  parentId: id.nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
/** Ask for a sector/category that is not listed. */
export const SectorRequestSchema = z.object({
  name: z.string().trim().min(2, 'Enter the name of the work').max(80),
  parentId: id.optional(),
  note: z.string().trim().max(300).optional(),
});
export type SectorRequestInput = z.infer<typeof SectorRequestSchema>;
export const SectorRequestResolveSchema = z.object({
  decision: z.enum(['ADD', 'DECLINE']),
  /** For ADD: create the category with this name (defaults to the request's name) under parentId. */
  name: z.string().trim().min(2).max(60).optional(),
  parentId: id.optional(),
  note: z.string().trim().max(300).optional(),
});
export const AdminDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().max(500).optional(),
});
export const AdminUserStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']), reason: z.string().max(500).optional() });

// ---------- jobs (provider hiring posts; phone-reveal only, no in-app applications) ----------
export const JobType = z.enum(['FULL_TIME', 'PART_TIME', 'GIG']);
export const JobStatus = z.enum(['OPEN', 'PAUSED', 'CLOSED']);
const payRangeOk = (v: { payMinPaise?: number; payMaxPaise?: number }) => !(v.payMinPaise != null && v.payMaxPaise != null) || v.payMinPaise <= v.payMaxPaise;
const payRangeRefinement = { message: 'Minimum pay must not exceed maximum pay', path: ['payMinPaise'] };
const jobPostingShape = {
  title: z.string().trim().min(4).max(100),
  description: z.string().trim().min(10).max(2000),
  jobType: JobType.default('FULL_TIME'),
  categoryId: id.optional(),
  payMinPaise: z.coerce.number().int().min(0).optional(),
  payMaxPaise: z.coerce.number().int().min(0).optional(),
  payUnit: z.string().trim().max(20).optional(),
  city: z.string().trim().max(60).optional(),
  locality: z.string().trim().max(80).optional(),
  lat: lat.optional(),
  lng: lng.optional(),
  openings: z.coerce.number().int().min(1).max(999).default(1),
  closesAt: z.coerce.date().optional(),
};
export const JobPostingSchema = z.object(jobPostingShape).refine(payRangeOk, payRangeRefinement);
/** Same fields, all optional, for partial updates (PATCH) — kept separate since .refine() drops .partial(). */
export const JobPostingUpdateSchema = z.object(jobPostingShape).partial().refine(payRangeOk, payRangeRefinement);
export const JobStatusUpdateSchema = z.object({ status: JobStatus });

// ---------- live requests ("Request now": on-demand broadcast; app only connects) ----------
export const CreateLiveRequestSchema = z.object({
  categoryId: id,
  lat,
  lng,
  note: z.string().trim().max(240).optional(),
  urgent: z.coerce.boolean().optional().default(false),
  /** null/omitted = needed now; a future time = scheduled (Phase 3). */
  scheduledFor: z.coerce.date().optional(),
});
export const LiveRespondSchema = z.object({
  etaMinutes: z.coerce.number().int().min(0).max(240).optional(),
  message: z.string().trim().max(240).optional(),
});
export const LiveRequestSettingsSchema = z.object({
  acceptsLiveRequests: z.boolean().optional(),
  quietHoursStart: z.number().int().min(0).max(1439).nullable().optional(),
  quietHoursEnd: z.number().int().min(0).max(1439).nullable().optional(),
});
export const JobSearchSchema = cursorQuery.extend({
  q: z.string().trim().max(100).optional(),
  categoryId: id.optional(),
  city: z.string().trim().max(60).optional(),
  jobType: JobType.optional(),
  lat: lat.optional(),
  lng: lng.optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(25),
});

// Inferred input types
export type OtpVerifyInput = z.infer<typeof OtpVerifySchema>;
export type GoogleLoginInput = z.infer<typeof GoogleLoginSchema>;
export type AppleLoginInput = z.infer<typeof AppleLoginSchema>;
export type UpdateMeInput = z.infer<typeof UpdateMeSchema>;
export type ProviderBasicsInput = z.infer<typeof ProviderBasicsSchema>;
export type ProviderLocationInput = z.infer<typeof ProviderLocationSchema>;
export type QuickListingInput = z.input<typeof QuickListingSchema>;
export type ServiceOfferingInput = z.infer<typeof ServiceOfferingSchema>;
export type AvailabilityInput = z.infer<typeof AvailabilitySchema>;
export type PortfolioItemInput = z.infer<typeof PortfolioItemSchema>;
export type CredentialInput = z.input<typeof CredentialSchema>;
export type DiscoverySearchInput = z.infer<typeof DiscoverySearchSchema>;
export type SetStatusInput = z.infer<typeof SetStatusSchema>;
export type ContactSettingsInput = z.infer<typeof ContactSettingsSchema>;
export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
export type CreateReportInput = z.infer<typeof CreateReportSchema>;
export type PlanInput = z.infer<typeof PlanSchema>;
export type CategoryInput = z.infer<typeof CategorySchema>;
export type JobPostingInput = z.infer<typeof JobPostingSchema>;
export type JobSearchInput = z.infer<typeof JobSearchSchema>;
export type CreateLiveRequestInput = z.infer<typeof CreateLiveRequestSchema>;
export type LiveRespondInput = z.infer<typeof LiveRespondSchema>;
export type LiveRequestSettingsInput = z.infer<typeof LiveRequestSettingsSchema>;
export { z };
