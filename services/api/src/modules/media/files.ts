import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env';
import { logger } from '../../lib/core';
import { AppError } from '../../lib/http';

export const cloudinaryConfigured = () => !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

const ascii = (b: Buffer, from: number, to: number) => b.subarray(from, to).toString('latin1');

/** The real file type from its first bytes, whatever the sender calls it. */
export function sniffType(b: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | 'mp4' | 'audio/webm' | 'audio/mpeg' | 'audio/aac' | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'image/webp';
  if (ascii(b, 0, 5) === '%PDF-') return 'application/pdf';
  if (ascii(b, 4, 8) === 'ftyp') return 'mp4';
  if (b.readUInt32BE(0) === 0x1a45dfa3) return 'audio/webm';
  if (ascii(b, 0, 3) === 'ID3') return 'audio/mpeg';
  if (b[0] === 0xff && (b[1]! & 0xf6) === 0xf0) return 'audio/aac';
  if (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
}
export function contentMatches(declared: string, b: Buffer): boolean {
  const real = sniffType(b);
  return real === 'mp4' ? declared === 'video/mp4' || declared === 'audio/mp4' : real === declared;
}

/**
 * Real formats Cloudinary may accept for each purpose. Signed into the upload, so it cannot be changed by the
 * sender: Cloudinary reads the file itself and refuses anything else (SVG and HTML included).
 */
const IMAGES = 'jpg,png,webp,heic,heif';
export const UPLOAD_FORMATS: Record<string, string> = {
  AVATAR: IMAGES, COVER: IMAGES, ENQUIRY: IMAGES,
  PORTFOLIO: `${IMAGES},mp4,mov,pdf`, VERIFICATION: `${IMAGES},pdf`, SUPPORT: `${IMAGES},pdf`,
  AUDIO: 'm4a,mp4,mp3,webm,aac,mov',
};

/** Files staff will open must be ones uploaded through us, not a link to somewhere else. */
export function assertOwnUploads(urls: string[]) {
  if (!cloudinaryConfigured()) return;
  const base = `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/`;
  if (urls.some((u) => !u.startsWith(base))) throw new AppError(422, 'UNKNOWN_FILE', 'Upload the file here instead of using a link');
}

/** Deletes everything a person uploaded (their folder). Best effort: failures are logged for a manual retry. */
export async function deleteUserFiles(userId: string): Promise<void> {
  if (!cloudinaryConfigured() || env.NODE_ENV === 'test' || !/^[a-z0-9]{10,}$/i.test(userId)) return;
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET });
  for (const resource_type of ['image', 'video', 'raw'] as const) {
    for (const type of ['upload', 'authenticated'] as const) {
      try {
        for (let more = true, n = 0; more && n < 20; n++) {
          const r = (await cloudinary.api.delete_resources_by_prefix(`help/${userId}/`, { resource_type, type })) as { partial?: boolean };
          more = !!r.partial;
        }
      } catch (e) {
        logger.warn({ userId, resource_type, type, reason: (e as { message?: string }).message }, 'could not delete uploaded files');
      }
    }
  }
}
