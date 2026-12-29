import { prisma } from '../../lib/core';
import { open } from '../../lib/seal';
import { deleteUserFiles } from '../media/files';
import { revokeAppleToken } from '../../integrations/apple';

const GONE = '[deleted]';

/**
 * DPDP erasure. The account row stays as an empty "Deleted user" so other people's chats, reviews and the payment
 * records we must keep by law still point somewhere; everything personal is deleted or blanked, in every table.
 * Reviews stay without a name, as the privacy policy says. Safe to run again on an already deleted account.
 * A new table that holds personal data must be added here and to test/security.test.ts.
 */
export async function deleteAccount(userId: string) {
  const now = new Date();
  const before = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, phone: true, identities: { select: { email: true, provider: true, providerUserId: true, appleRefreshToken: true } } } });
  const appleTokens = before.identities.map((i) => open(i.appleRefreshToken)).filter((t): t is string => !!t);
  const addresses = [...new Set([before.email, before.phone, ...before.identities.flatMap((i) => [i.email, i.provider === 'PHONE' || i.provider === 'EMAIL' ? i.providerUserId : null])].filter((x): x is string => !!x))];
  await prisma.$transaction(async (tx) => {
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.session.updateMany({ where: { userId }, data: { ip: null, userAgent: null, deviceName: null } });
    await tx.authIdentity.deleteMany({ where: { userId } });
    await tx.pushToken.deleteMany({ where: { userId } });
    await tx.savedProfessional.deleteMany({ where: { userId } });
    await tx.recentSearch.deleteMany({ where: { userId } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.whatsAppLog.deleteMany({ where: { userId } });
    await tx.notificationPreference.deleteMany({ where: { userId } });
    await tx.providerView.deleteMany({ where: { userId } });
    await tx.recommendation.deleteMany({ where: { userId } });
    await tx.sectorRequest.deleteMany({ where: { userId } });
    await tx.liveRequest.deleteMany({ where: { customerId: userId } });
    await tx.block.deleteMany({ where: { blockerId: userId } });
    await tx.contactEvent.updateMany({ where: { userId }, data: { userId: null } });
    // The other side's notifications carry this person's name, photo and message text.
    const chats = await tx.conversation.findMany({ where: { OR: [{ customerId: userId }, { provider: { userId } }] }, select: { id: true } });
    if (chats.length) await tx.notification.deleteMany({ where: { groupKey: { in: chats.map((c) => `msg:${c.id}`) } } });
    await tx.message.updateMany({ where: { senderId: userId }, data: { body: GONE } });
    await tx.report.updateMany({ where: { reporterId: userId }, data: { details: null } });
    await tx.supportTicket.updateMany({ where: { userId }, data: { subject: GONE, status: 'CLOSED' } });
    await tx.supportMessage.updateMany({ where: { ticket: { userId } }, data: { body: GONE, attachments: [] } });
    if (addresses.length) {
      await tx.otpChallenge.deleteMany({ where: { phone: { in: addresses } } });
      await tx.emailLog.deleteMany({ where: { to: { in: addresses } } });
    }
    const provider = await tx.providerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (provider) {
      const mine = { where: { providerId: provider.id } };
      await tx.providerProfile.update({
        where: { id: provider.id },
        data: {
          status: 'HIDDEN', isDiscoverable: false, deletedAt: now, displayName: 'Deleted professional', headline: null, bio: null,
          avatarUrl: null, coverUrl: null, voiceIntroUrl: null, lat: null, lng: null, locality: null, pinCode: null, city: null, areasServed: [], slug: `deleted-${provider.id}`,
          gender: null, workSetup: null, serviceDelivery: null, workStates: [], currentlyWorking: null, qualificationLevel: null, licenceStatus: null, licenceNumber: null, aadhaarLast4: null, aadhaarHash: null,
          contactEmail: null, showPhone: false, statusMessage: null, autoReplyText: null, quickReplies: [], languages: [], qualifications: [],
        },
      });
      await tx.slugHistory.deleteMany(mine);
      await tx.portfolioItem.deleteMany(mine);
      await tx.providerCredential.deleteMany(mine);
      await tx.providerSkill.deleteMany(mine);
      await tx.serviceOffering.deleteMany(mine);
      await tx.availabilityRule.deleteMany(mine);
      await tx.availabilityException.deleteMany(mine);
      await tx.jobPosting.deleteMany(mine);
      await tx.liveRequestResponse.deleteMany(mine);
      await tx.verification.updateMany({ ...mine, data: { documentUrl: null, label: null, reviewNote: null } });
      await tx.idCheck.deleteMany(mine);
      await tx.review.updateMany({ ...mine, data: { reply: null } });
    }
    await tx.user.update({
      where: { id: userId },
      data: { status: 'DELETED', deletedAt: now, name: 'Deleted user', email: null, emailVerified: false, phone: null, phoneVerified: false, avatarUrl: null, city: null, lat: null, lng: null },
    });
  }, { timeout: 20_000 });
  // Apple requires revoking Sign in with Apple when the account is deleted.
  await Promise.all(appleTokens.map((t) => revokeAppleToken(t)));
  await deleteUserFiles(userId);
}

/** DPDP right of access: everything we hold about the user as JSON. */
export async function exportAccount(userId: string): Promise<Record<string, unknown>> {
  const [user, provider, conversations, messages, reviews, saved, searches, notifications, consents] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { identities: { select: { provider: true, email: true, createdAt: true } } } }),
    prisma.providerProfile.findUnique({ where: { userId }, include: { services: true, availability: true, portfolio: true, credentials: { where: { deletedAt: null } }, verifications: { select: { type: true, status: true, createdAt: true } } } }),
    prisma.conversation.findMany({ where: { OR: [{ customerId: userId }, { provider: { userId } }] } }),
    prisma.message.findMany({ where: { senderId: userId } }),
    prisma.review.findMany({ where: { authorId: userId } }),
    prisma.savedProfessional.findMany({ where: { userId } }),
    prisma.recentSearch.findMany({ where: { userId } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.consent.findMany({ where: { userId } }),
  ]);
  return { exportedAt: new Date().toISOString(), user, providerProfile: provider && { ...provider, licenceNumber: open(provider.licenceNumber), aadhaarHash: undefined }, conversations, messages, reviews, saved, recentSearches: searches, notifications, consents };
}
