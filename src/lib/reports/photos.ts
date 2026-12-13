// Server-only: imports sharp (native) and the Blob SDK.
import crypto from 'crypto';
import sharp from 'sharp';
import exifr from 'exifr';
import { del, get, put } from '@vercel/blob';
import { MAX_PHOTO_BYTES } from './constants';

/** Longest edge of the public copy. */
const PUBLIC_MAX_EDGE = 1600;
/** Smaller copy sent to Gemini for triage (fewer tokens, same judgement). */
const TRIAGE_MAX_EDGE = 768;

export class PhotoError extends Error {
  constructor(
    message: string,
    readonly code: 'missing' | 'too_large' | 'not_image' | 'storage'
  ) {
    super(message);
  }
}

/**
 * Blob credentials: a read-write token (local / older stores) or OIDC with a
 * store id (stores connected to a Vercel project).
 */
export function isBlobConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && (process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL))
  );
}

export async function readCapped(stream: ReadableStream<Uint8Array>, cap: number): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw new PhotoError('Photo is larger than 15 MB.', 'too_large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export interface ProcessedPhoto {
  position: number;
  originalPathname: string;
  publicPathname: string;
  width: number;
  height: number;
  sha256: string;
  exifTakenAt: Date | null;
  exifLat: number | null;
  exifLng: number | null;
  /** Kept in memory for AI triage in the same request; never stored. */
  triageJpeg: Buffer;
}

function validDate(v: unknown): Date | null {
  return v instanceof Date && !Number.isNaN(v.getTime()) ? v : null;
}
function validCoord(v: unknown, max: number): number | null {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max && v !== 0 ? v : null;
}

/**
 * Reads a private original, records its EXIF (time + GPS, moderators only),
 * and writes an EXIF-free, rotated, resized JPEG as the public copy.
 */
export async function processPhoto(originalPathname: string, position: number): Promise<ProcessedPhoto> {
  const res = await get(originalPathname, { access: 'private', useCache: false }).catch(() => null);
  if (!res || res.statusCode !== 200) throw new PhotoError('A photo upload is missing. Please add it again.', 'missing');
  if (res.blob.size > MAX_PHOTO_BYTES) throw new PhotoError('Photo is larger than 15 MB.', 'too_large');

  const original = await readCapped(res.stream, MAX_PHOTO_BYTES);
  const sha256 = crypto.createHash('sha256').update(original).digest('hex');

  // Decode first: rejects anything that is not really an image, whatever its name says.
  const meta = await sharp(original, { limitInputPixels: 60_000_000 })
    .metadata()
    .catch(() => {
      throw new PhotoError('That file is not a photo we can read.', 'not_image');
    });
  if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) {
    throw new PhotoError('Photos must be JPEG, PNG or WebP.', 'not_image');
  }

  const exif = (await exifr
    .parse(original, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false })
    .catch(() => null)) as Record<string, unknown> | null;

  // sharp drops all metadata (EXIF, GPS, XMP) unless told to keep it.
  const base = sharp(original, { limitInputPixels: 60_000_000 }).rotate();
  const [publicImg, triageJpeg] = await Promise.all([
    base
      .clone()
      .resize({ width: PUBLIC_MAX_EDGE, height: PUBLIC_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true }),
    base
      .clone()
      .resize({ width: TRIAGE_MAX_EDGE, height: TRIAGE_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 75 })
      .toBuffer(),
  ]);

  const publicPathname = `public/${crypto.randomUUID()}.jpg`;
  try {
    await put(publicPathname, publicImg.data, {
      access: 'private',
      contentType: 'image/jpeg',
      addRandomSuffix: false,
      allowOverwrite: false,
    });
  } catch (err) {
    console.error('[photos] put failed:', err instanceof Error ? err.message : err);
    throw new PhotoError('Could not save the photo. Please try again.', 'storage');
  }

  return {
    position,
    originalPathname,
    publicPathname,
    width: publicImg.info.width,
    height: publicImg.info.height,
    sha256,
    exifTakenAt: validDate(exif?.DateTimeOriginal) ?? validDate(exif?.CreateDate),
    exifLat: validCoord(exif?.latitude, 90),
    exifLng: validCoord(exif?.longitude, 180),
    triageJpeg,
  };
}

/** Best-effort cleanup of public copies when the report could not be saved. */
export async function deletePublicCopies(photos: Pick<ProcessedPhoto, 'publicPathname'>[]): Promise<void> {
  if (photos.length === 0) return;
  await del(photos.map((p) => p.publicPathname)).catch((err) =>
    console.warn('[photos] cleanup failed:', err instanceof Error ? err.message : err)
  );
}
