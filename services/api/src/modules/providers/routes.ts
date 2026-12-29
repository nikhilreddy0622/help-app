import { Router } from 'express';
import { z } from 'zod';
import {
  QuickListingSchema, ContactSettingsSchema, CredentialSchema, PortfolioItemSchema, ProviderBasicsSchema, QuickRepliesSchema, SetStatusSchema, VisibilitySchema, ProviderLocationSchema, ProviderSkillsSchema, ServiceOfferingSchema, SubmitVerificationSchema, cursorQuery, lat, lng,
} from '@help/validation';
import { prisma } from '../../lib/core';
import { byUser, limiter } from '../../lib/limiter';
import { seal } from '../../lib/seal';
import { assertOwnUploads } from '../media/files';
import { env } from '../../config/env';
import { AppError, ah, conflict, created, forbidden, notFound, ok, page, parse } from '../../lib/http';
import { optionalUser, requireUser } from '../../middleware/auth';
import { refreshDiscoverability } from './entitlement';
import { recordView, reviewDto, serviceDto } from './cards';
import { CREDENTIAL_LIMIT, parseHelpId, shortWork, STATE_CODES } from '@help/domain';
import { createHmac } from 'node:crypto';
import { finishIdCheck, idCheckState, mockPage, returnPage, startIdCheck } from './id-check';
import { mockDigilocker } from '../../integrations/digilocker';
import {
  assertCategory, confirmStatus, credentialDto, contactSettings, dashboard, insights, setStatus, setVisibility, ensureSlug, myProviderDto, publicProfile, publishProvider, recompute, requireOwnProvider, unpublishProvider, upsertSkills,
} from './service';

export const providersRouter = Router();

const coordQuery = z.object({ lat: lat.optional(), lng: lng.optional() });

// ---------- self-management (must precede /:slug) ----------
const me = Router();
me.use(requireUser);

me.get('/', ah(async (req, res) => {
  const p = await prisma.providerProfile.findFirst({ where: { userId: req.user!.id, deletedAt: null }, select: { id: true } });
  ok(res, p ? await myProviderDto(p.id) : null);
}));

me.post('/', ah(async (req, res) => {
  const b = parse(ProviderBasicsSchema, req.body);
  if (await prisma.providerProfile.findFirst({ where: { userId: req.user!.id } })) throw conflict('You already have a provider profile', 'PROVIDER_EXISTS');
  await assertCategory(b.primaryCategoryId);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { phoneVerified: true } });
  const p = await prisma.providerProfile.create({
    data: {
      userId: req.user!.id,
      slug: `p-${Math.random().toString(36).slice(2, 10)}`,
      displayName: b.displayName,
      headline: b.headline,
      bio: b.bio,
      avatarUrl: b.avatarUrl,
      coverUrl: b.coverUrl,
      primaryCategoryId: b.primaryCategoryId,
      experienceYears: b.experienceYears,
      languages: b.languages,
      qualifications: b.qualifications,
      gender: b.gender, currentlyWorking: b.currentlyWorking, qualificationLevel: b.qualificationLevel,
      licenceStatus: b.licenceStatus, licenceNumber: b.licenceNumber && seal(b.licenceNumber), workSetup: b.workSetup, serviceDelivery: b.serviceDelivery,
      ...(b.serviceDelivery ? { serviceMode: b.serviceDelivery === 'ONLINE' ? 'REMOTE' as const : 'ONSITE' as const } : {}),
      mobileVerified: user.phoneVerified,
    },
  });
  await ensureSlug(p.id);
  await recompute(p.id);
  created(res, await myProviderDto(p.id));
}));

/**
 * One-page listing: creates or updates the profile, location, default hours (Mon–Sat 9–7 if none) and publishes.
 * Aadhaar: only the last 4 digits and a keyed hash are stored; the full number is discarded here.
 */
me.post('/quick', ah(async (req, res) => {
  const b = parse(QuickListingSchema, req.body);
  await assertCategory(b.primaryCategoryId);
  const cat = await prisma.category.findUniqueOrThrow({ where: { id: b.primaryCategoryId }, select: { name: true, keywords: true } });
  // Aadhaar is optional now; when given, only the last 4 digits and a keyed hash are kept.
  const aadhaarHash = b.aadhaar ? createHmac('sha256', env.JWT_REFRESH_SECRET).update(`aadhaar:${b.aadhaar}`).digest('hex') : undefined;
  if (aadhaarHash) {
    const owner = await prisma.providerProfile.findFirst({ where: { aadhaarHash }, select: { userId: true } });
    if (owner && owner.userId !== req.user!.id) throw conflict('This Aadhaar number is already used by another profile', 'AADHAAR_TAKEN');
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { phoneVerified: true } });
  const years = b.experienceYears;
  const work = b.workTitle ?? shortWork(cat.name);
  // "Others" with their own work name: the admin team sees it as a request to add that sector.
  if (b.workTitle) {
    const asked = await prisma.sectorRequest.findFirst({ where: { userId: req.user!.id, name: { equals: b.workTitle, mode: 'insensitive' } }, select: { id: true } });
    if (!asked) await prisma.sectorRequest.create({ data: { userId: req.user!.id, name: b.workTitle, note: 'From registration (Others)' } });
  }
  const data = {
    displayName: b.displayName, avatarUrl: b.avatarUrl, primaryCategoryId: b.primaryCategoryId, experienceYears: years,
    headline: `${work}${years ? ` · ${years >= 10 ? '10+' : years} yrs` : ''}`.slice(0, 100),
    serviceDelivery: b.serviceDelivery, serviceMode: b.serviceDelivery === 'ONLINE' ? ('REMOTE' as const) : ('ONSITE' as const),
    city: b.city, pinCode: b.pinCode, locality: b.locality, lat: b.lat, lng: b.lng,
    ...(b.aadhaar ? { aadhaarLast4: b.aadhaar.slice(-4), aadhaarHash } : {}),
    ...(b.licenceNumber ? { licenceNumber: seal(b.licenceNumber), licenceStatus: 'YES' as const } : {}),
    ...(b.bio != null ? { bio: b.bio } : {}),
    ...(b.contactEmail !== undefined ? { contactEmail: b.contactEmail || null } : {}),
    ...workArea(b.workScope, b.workStates),
    ...(b.languages.length ? { languages: b.languages } : {}),
  };
  const existing = await prisma.providerProfile.findFirst({ where: { userId: req.user!.id, deletedAt: null }, select: { id: true } });
  const p = existing
    ? await prisma.providerProfile.update({ where: { id: existing.id }, data })
    : await prisma.providerProfile.create({ data: { ...data, userId: req.user!.id, slug: `p-${Math.random().toString(36).slice(2, 10)}`, mobileVerified: user.phoneVerified } });
  await prisma.user.update({ where: { id: req.user!.id }, data: { avatarUrl: b.avatarUrl } });
  const skills = [...new Set([...(b.workTitle ? [b.workTitle.slice(0, 40)] : []), ...b.skills])];
  if (skills.length) await upsertSkills(p.id, skills);
  if (!(await prisma.availabilityRule.count({ where: { providerId: p.id } }))) {
    await prisma.availabilityRule.createMany({ data: [1, 2, 3, 4, 5, 6].map((weekday) => ({ providerId: p.id, weekday, startMinute: 540, endMinute: 1140 })) });
  }
  await ensureSlug(p.id);
  await recompute(p.id);
  const fresh = await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.id }, select: { status: true } });
  if (fresh.status === 'DRAFT' || fresh.status === 'HIDDEN') await publishProvider(p.id);
  await refreshDiscoverability(p.id);
  ok(res, await myProviderDto(p.id));
}));

me.patch('/', ah(async (req, res) => {
  const b = parse(ProviderBasicsSchema.partial(), req.body);
  const p = await requireOwnProvider(req.user!.id);
  if (b.primaryCategoryId) await assertCategory(b.primaryCategoryId);
  await prisma.providerProfile.update({ where: { id: p.id }, data: { ...b, ...(b.licenceNumber ? { licenceNumber: seal(b.licenceNumber) } : {}), ...(b.serviceDelivery ? { serviceMode: b.serviceDelivery === 'ONLINE' ? 'REMOTE' as const : 'ONSITE' as const } : {}) } });
  if (b.avatarUrl) await prisma.user.update({ where: { id: req.user!.id }, data: { avatarUrl: b.avatarUrl } });
  await ensureSlug(p.id);
  await recompute(p.id);
  ok(res, await myProviderDto(p.id));
}));

me.put('/skills', ah(async (req, res) => {
  const { skills } = parse(ProviderSkillsSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  await upsertSkills(p.id, skills);
  await recompute(p.id);
  ok(res, await myProviderDto(p.id));
}));

/** Work area fields for an update: states only count for STATE scope; nothing given leaves them as they are. */
function workArea(scope?: 'LOCAL' | 'STATE' | 'COUNTRY', states?: string[]) {
  if (!scope) return {};
  const clean = [...new Set((states ?? []).filter((c) => STATE_CODES.includes(c)))];
  if (scope === 'STATE' && !clean.length) throw new AppError(400, 'NO_STATES', 'Choose at least one state');
  return { workScope: scope, workStates: scope === 'STATE' ? clean : [] };
}

me.put('/location', ah(async (req, res) => {
  const b = parse(ProviderLocationSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  const { workScope, workStates, ...loc } = b;
  await prisma.providerProfile.update({ where: { id: p.id }, data: { ...loc, ...workArea(workScope, workStates) } });
  await ensureSlug(p.id);
  await recompute(p.id);
  await refreshDiscoverability(p.id);
  ok(res, await myProviderDto(p.id));
}));

me.post('/services', ah(async (req, res) => {
  const b = parse(ServiceOfferingSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  if ((await prisma.serviceOffering.count({ where: { providerId: p.id, isActive: true } })) >= 30) throw conflict('Service limit reached', 'LIMIT_REACHED');
  if (b.categoryId) await assertCategory(b.categoryId);
  const s = await prisma.serviceOffering.create({ data: { ...b, providerId: p.id } });
  await recompute(p.id);
  created(res, serviceDto(s));
}));

me.patch('/services/:id', ah(async (req, res) => {
  const b = parse(ServiceOfferingSchema.partial(), req.body);
  const p = await requireOwnProvider(req.user!.id);
  const s = await prisma.serviceOffering.findFirst({ where: { id: String(req.params.id), providerId: p.id, isActive: true } });
  if (!s) throw notFound('Service');
  if (b.categoryId) await assertCategory(b.categoryId);
  ok(res, serviceDto(await prisma.serviceOffering.update({ where: { id: s.id }, data: b })));
}));

me.delete('/services/:id', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  const { count } = await prisma.serviceOffering.updateMany({ where: { id: String(req.params.id), providerId: p.id, isActive: true }, data: { isActive: false } });
  if (!count) throw notFound('Service');
  await recompute(p.id);
  ok(res, { deleted: true });
}));

me.post('/portfolio', ah(async (req, res) => {
  const b = parse(PortfolioItemSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  if ((await prisma.portfolioItem.count({ where: { providerId: p.id, deletedAt: null } })) >= 30) throw conflict('Portfolio limit reached', 'LIMIT_REACHED');
  const i = await prisma.portfolioItem.create({ data: { ...b, providerId: p.id } });
  await recompute(p.id);
  created(res, { id: i.id, kind: i.kind, url: i.url, title: i.title, description: i.description });
}));

me.delete('/portfolio/:id', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  const { count } = await prisma.portfolioItem.updateMany({ where: { id: String(req.params.id), providerId: p.id, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!count) throw notFound('Portfolio item');
  await recompute(p.id);
  ok(res, { deleted: true });
}));

// ---- certificates, medals/awards, achievements (optional showcase) ----
const monthStart = (ym?: string) => (ym ? new Date(`${ym}-01T00:00:00Z`) : null);
const credentialData = (b: ReturnType<typeof CredentialSchema.parse>) => ({
  kind: b.kind, title: b.title, issuer: b.issuer ?? null, issuedOn: monthStart(b.issuedOn), expiresOn: monthStart(b.expiresOn),
  credentialId: b.credentialId ?? null, credentialUrl: b.credentialUrl ?? null, description: b.description ?? null, mediaUrl: b.mediaUrl ?? null,
});

me.get('/credentials', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  const rows = await prisma.providerCredential.findMany({ where: { providerId: p.id, deletedAt: null }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  ok(res, rows.map(credentialDto));
}));

me.post('/credentials', ah(async (req, res) => {
  const b = parse(CredentialSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  if ((await prisma.providerCredential.count({ where: { providerId: p.id, deletedAt: null } })) >= CREDENTIAL_LIMIT) throw conflict(`You can add up to ${CREDENTIAL_LIMIT}`, 'LIMIT_REACHED');
  created(res, credentialDto(await prisma.providerCredential.create({ data: { ...credentialData(b), providerId: p.id } })));
}));

/** Full replace (the form always sends every field; empty = cleared). */
me.put('/credentials/:id', ah(async (req, res) => {
  const b = parse(CredentialSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  const { count } = await prisma.providerCredential.updateMany({ where: { id: String(req.params.id), providerId: p.id, deletedAt: null }, data: credentialData(b) });
  if (!count) throw notFound('Item');
  ok(res, credentialDto(await prisma.providerCredential.findUniqueOrThrow({ where: { id: String(req.params.id) } })));
}));

me.delete('/credentials/:id', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  const { count } = await prisma.providerCredential.updateMany({ where: { id: String(req.params.id), providerId: p.id, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!count) throw notFound('Item');
  ok(res, { deleted: true });
}));

me.get('/preview', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await publicProfile({ id: p.id }));
}));

me.post('/publish', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  await publishProvider(p.id);
  ok(res, await myProviderDto(p.id));
}));

me.post('/unpublish', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  await unpublishProvider(p.id);
  ok(res, await myProviderDto(p.id));
}));

me.get('/dashboard', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await dashboard(p.id));
}));

me.put('/status', ah(async (req, res) => {
  const b = parse(SetStatusSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await setStatus(p.id, b));
}));

me.post('/status/confirm', ah(async (req, res) => ok(res, await confirmStatus((await requireOwnProvider(req.user!.id)).id))));

me.put('/visibility', ah(async (req, res) => {
  const { visible } = parse(VisibilitySchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await setVisibility(p.id, visible));
}));

me.get('/insights', ah(async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().refine((d) => [7, 30, 90].includes(d), 'days must be 7, 30 or 90').default(30) }), req.query);
  ok(res, await insights((await requireOwnProvider(req.user!.id)).id, days));
}));

me.get('/contact-settings', ah(async (req, res) => ok(res, await contactSettings((await requireOwnProvider(req.user!.id)).id))));
me.put('/contact-settings', ah(async (req, res) => {
  const b = parse(ContactSettingsSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  await prisma.providerProfile.update({ where: { id: p.id }, data: b });
  ok(res, await contactSettings(p.id));
}));

me.get('/quick-replies', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  ok(res, { replies: p.quickReplies });
}));
me.put('/quick-replies', ah(async (req, res) => {
  const { replies } = parse(QuickRepliesSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  await prisma.providerProfile.update({ where: { id: p.id }, data: { quickReplies: replies } });
  ok(res, { replies });
}));

me.post('/verifications', ah(async (req, res) => {
  const b = parse(SubmitVerificationSchema, req.body);
  const p = await requireOwnProvider(req.user!.id);
  if (await prisma.verification.findFirst({ where: { providerId: p.id, type: b.type, status: 'PENDING' } })) throw conflict('A verification of this type is already pending', 'ALREADY_PENDING');
  assertOwnUploads([b.documentUrl]);
  const v = await prisma.verification.create({ data: { providerId: p.id, type: b.type, documentUrl: b.documentUrl, label: b.label, status: 'PENDING' } });
  created(res, { id: v.id, status: v.status });
}));

/** Save or remove the 15-second voice intro (URL from a signed AUDIO upload). */
me.put('/voice', ah(async (req, res) => {
  const b = parse(z.object({ url: z.string().url().max(500).nullable() }), req.body);
  const p = await requireOwnProvider(req.user!.id);
  await prisma.providerProfile.update({ where: { id: p.id }, data: { voiceIntroUrl: b.url } });
  ok(res, { voiceIntroUrl: b.url });
}));

// ---------- ID check with DigiLocker ----------
const apiBase = (req: import('express').Request) => `${req.protocol}://${req.get('host')}/api/v1`;
const idCheckLimiter = limiter({ name: 'id-check', windowMs: 60_000, limit: 20, keyGenerator: byUser });
me.get('/id-check', ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await idCheckState(p));
}));
me.post('/id-check', idCheckLimiter, ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  created(res, await startIdCheck(p, apiBase(req)));
}));
me.post('/id-check/:ref/finish', idCheckLimiter, ah(async (req, res) => {
  const p = await requireOwnProvider(req.user!.id);
  ok(res, await finishIdCheck(p, String(req.params.ref)));
}));

providersRouter.use('/me', me);

// DigiLocker sends the person here when they finish; the page only points back to the app.
providersRouter.get('/id-check/return', ah(async (req, res) => {
  const ref = String(req.query.ref ?? '').replace(/[^\w-]/g, '').slice(0, 50);
  res.type('html').send(returnPage(ref));
}));
// Local fake DigiLocker (DIGILOCKER=mock, never in production).
providersRouter.get('/id-check/mock', ah(async (req, res) => {
  if (!mockDigilocker.enabled()) throw notFound('Page');
  const ref = String(req.query.ref ?? '').replace(/[^\w-]/g, '').slice(0, 50);
  res.type('html').send(mockPage(ref, apiBase(req)));
}));
providersRouter.get('/id-check/mock/decide', ah(async (req, res) => {
  if (!mockDigilocker.enabled()) throw notFound('Page');
  const ref = String(req.query.ref ?? '').replace(/[^\w-]/g, '').slice(0, 50);
  mockDigilocker.decide(ref, req.query.allow === '1');
  res.redirect(`${apiBase(req)}/providers/id-check/return?ref=${ref}`);
}));

// ---------- help ID lookup ----------
/** Find a listed professional by help ID ("HLP 8185 5133", "81855133"). Returns only the public page slug. */
providersRouter.get('/id/:helpId', ah(async (req, res) => {
  const id = parseHelpId(String(req.params.helpId));
  if (!id) throw new AppError(422, 'BAD_HELP_ID', 'That is not a help ID. It looks like AP 1234 5678.');
  const p = await prisma.providerProfile.findFirst({ where: { helpId: id, isDiscoverable: true, deletedAt: null }, select: { slug: true } });
  if (!p) throw notFound('help ID');
  ok(res, { slug: p.slug });
}));

// ---------- neighbour recommendations ----------
const recommendLimiter = limiter({
  name: 'recommend', windowMs: 86_400_000, limit: 20, keyGenerator: byUser,
  error: { code: 'RECOMMEND_LIMIT', message: 'You have recommended a lot of people today. Try again tomorrow.' },
});
async function recommendTarget(providerId: string, userId: string) {
  const p = await prisma.providerProfile.findFirst({ where: { id: providerId, deletedAt: null, isDiscoverable: true }, select: { id: true, userId: true } });
  if (!p) throw notFound('Provider');
  if (p.userId === userId) throw forbidden('You cannot recommend yourself');
  return p;
}
/** "I recommend this person". One per person; who recommended is never shown, only the count. */
providersRouter.post('/:providerId/recommend', requireUser, recommendLimiter, ah(async (req, res) => {
  const p = await recommendTarget(String(req.params.providerId), req.user!.id);
  const blocked = await prisma.block.findFirst({ where: { OR: [{ blockerId: req.user!.id, blockedId: p.userId }, { blockerId: p.userId, blockedId: req.user!.id }] }, select: { blockerId: true } });
  if (blocked) throw new AppError(403, 'BLOCKED', 'You cannot recommend this professional');
  await prisma.recommendation.upsert({ where: { providerId_userId: { providerId: p.id, userId: req.user!.id } }, create: { providerId: p.id, userId: req.user!.id }, update: {} });
  ok(res, { recommended: true, count: await prisma.recommendation.count({ where: { providerId: p.id } }) });
}));
providersRouter.delete('/:providerId/recommend', requireUser, ah(async (req, res) => {
  const p = await recommendTarget(String(req.params.providerId), req.user!.id);
  await prisma.recommendation.deleteMany({ where: { providerId: p.id, userId: req.user!.id } });
  ok(res, { recommended: false, count: await prisma.recommendation.count({ where: { providerId: p.id } }) });
}));

// ---------- public ----------
/** Block the provider's account (chat between you is then refused). */
providersRouter.post('/:providerId/block', requireUser, ah(async (req, res) => {
  const p = await prisma.providerProfile.findFirst({ where: { id: String(req.params.providerId) }, select: { userId: true } });
  if (!p) throw notFound('Provider');
  if (p.userId === req.user!.id) throw forbidden('You cannot block yourself');
  await prisma.block.upsert({ where: { blockerId_blockedId: { blockerId: req.user!.id, blockedId: p.userId } }, create: { blockerId: req.user!.id, blockedId: p.userId }, update: {} });
  ok(res, { blocked: true });
}));

const revealLimiter = limiter({
  name: 'phone-reveal', windowMs: 86_400_000, limit: 30, keyGenerator: byUser,
  error: { code: 'PHONE_REVEAL_LIMIT', message: 'Daily phone reveal limit reached' },
});

/** Customer action: reveal the provider's phone (login required, provider must allow it). Logged as a contact event. */
providersRouter.post('/:providerId/phone', requireUser, revealLimiter, ah(async (req, res) => {
  const p = await prisma.providerProfile.findFirst({
    where: { id: String(req.params.providerId), deletedAt: null },
    select: { id: true, userId: true, isDiscoverable: true, showPhone: true, user: { select: { phone: true } } },
  });
  if (!p || !p.isDiscoverable) throw notFound('Provider');
  if (p.userId === req.user!.id) throw forbidden('This is your own profile');
  if (!p.showPhone || !p.user.phone) throw new AppError(403, 'PHONE_HIDDEN', 'This professional prefers chat');
  const blocked = await prisma.block.findFirst({
    where: { OR: [{ blockerId: req.user!.id, blockedId: p.userId }, { blockerId: p.userId, blockedId: req.user!.id }] },
    select: { blockerId: true },
  });
  if (blocked) throw new AppError(403, 'BLOCKED', 'You cannot contact this professional');
  await prisma.contactEvent.create({ data: { providerId: p.id, userId: req.user!.id, kind: 'PHONE_REVEALED' } });
  ok(res, { phone: p.user.phone });
}));

/** Customer action: reveal the email the professional chose to show (login required). Same limits as the phone. */
providersRouter.post('/:providerId/email', requireUser, revealLimiter, ah(async (req, res) => {
  const p = await prisma.providerProfile.findFirst({
    where: { id: String(req.params.providerId), deletedAt: null },
    select: { id: true, userId: true, isDiscoverable: true, contactEmail: true },
  });
  if (!p || !p.isDiscoverable) throw notFound('Provider');
  if (p.userId === req.user!.id) throw forbidden('This is your own profile');
  if (!p.contactEmail) throw new AppError(403, 'EMAIL_HIDDEN', 'This professional prefers chat');
  const blocked = await prisma.block.findFirst({
    where: { OR: [{ blockerId: req.user!.id, blockedId: p.userId }, { blockerId: p.userId, blockedId: req.user!.id }] },
    select: { blockerId: true },
  });
  if (blocked) throw new AppError(403, 'BLOCKED', 'You cannot contact this professional');
  ok(res, { email: p.contactEmail });
}));

providersRouter.get('/:providerId/reviews', ah(async (req, res) => {
  const q = parse(cursorQuery, req.query);
  const provider = await prisma.providerProfile.findFirst({ where: { id: String(req.params.providerId), status: 'PUBLISHED', deletedAt: null }, select: { id: true } });
  if (!provider) throw notFound('Provider');
  const rows = await prisma.review.findMany({
    where: { providerId: provider.id, status: 'VISIBLE' },
    include: { author: { select: { name: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
  });
  const { items, nextCursor } = page(rows, q.limit);
  ok(res, items.map(reviewDto), { nextCursor });
}));

providersRouter.get('/:slug', optionalUser, ah(async (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const c = parse(coordQuery, req.query);
  const from = c.lat != null && c.lng != null ? { lat: c.lat, lng: c.lng } : null;
  const profile = await publicProfile({ slug, isDiscoverable: true, deletedAt: null }, { from, viewerId: req.user?.id });
  if (profile) {
    const owner = await prisma.providerProfile.findUnique({ where: { id: profile.id }, select: { userId: true } });
    if (owner?.userId !== req.user?.id) recordView(profile.id, req.user?.id).catch(() => undefined);
    return ok(res, profile);
  }
  // Owners can preview their own profile before it is live (draft, no plan, or hidden).
  if (req.user) {
    const mine = await publicProfile({ slug, userId: req.user.id, deletedAt: null }, { from, viewerId: req.user.id });
    if (mine) return ok(res, { ...mine, preview: true });
  }
  const old = await prisma.slugHistory.findUnique({ where: { slug }, include: { provider: { select: { slug: true, isDiscoverable: true } } } });
  if (old?.provider.isDiscoverable) return ok(res, { redirectTo: old.provider.slug });
  throw notFound('Provider');
}));
