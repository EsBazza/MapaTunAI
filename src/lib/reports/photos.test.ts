import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import exifr from 'exifr';

// In-memory stand-in for the private Blob store.
const store = new Map<string, Buffer>();
vi.mock('@vercel/blob', () => ({
  get: vi.fn(async (pathname: string) => {
    const buf = store.get(pathname);
    if (!buf) return null;
    return {
      statusCode: 200,
      stream: new Blob([new Uint8Array(buf)]).stream(),
      blob: { size: buf.length, contentType: 'image/jpeg' },
    };
  }),
  put: vi.fn(async (pathname: string, body: Buffer) => {
    store.set(pathname, Buffer.from(body));
    return { pathname };
  }),
  del: vi.fn(async (paths: string[]) => paths.forEach((p) => store.delete(p))),
}));

const { processPhoto, PhotoError } = await import('./photos');

async function cameraPhoto(): Promise<Buffer> {
  return sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#7a8' } })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'Phone 1' },
      IFD2: { DateTimeOriginal: '2026:12:01 10:00:00' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '14/1 35/1 58/1', GPSLongitudeRef: 'E', GPSLongitude: '120/1 59/1 3/1' },
    })
    .toBuffer();
}

describe('processPhoto', () => {
  beforeEach(() => store.clear());

  it('keeps EXIF for moderators but strips it from the public copy', async () => {
    const original = await cameraPhoto();
    expect((await exifr.gps(original))?.latitude).toBeCloseTo(14.5994, 3);
    store.set('originals/24CD0103/rep/x.jpg', original);

    const p = await processPhoto('originals/24CD0103/rep/x.jpg', 0);

    expect(p.exifLat).toBeCloseTo(14.5994, 3);
    expect(p.exifLng).toBeCloseTo(120.9842, 3);
    expect(p.exifTakenAt).toBeInstanceOf(Date);
    expect(p.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(Math.max(p.width, p.height)).toBe(1600);

    const publicCopy = store.get(p.publicPathname)!;
    expect(p.publicPathname).toMatch(/^public\/[0-9a-f-]{36}\.jpg$/);
    const meta = await sharp(publicCopy).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(await exifr.parse(publicCopy).catch(() => undefined)).toBeUndefined();
    // Triage copy is small and also metadata-free.
    expect((await sharp(p.triageJpeg).metadata()).exif).toBeUndefined();
  });

  it('rejects files that are not images, whatever their name', async () => {
    store.set('originals/24CD0103/rep/fake.jpg', Buffer.from('<svg onload=alert(1)>'));
    await expect(processPhoto('originals/24CD0103/rep/fake.jpg', 0)).rejects.toBeInstanceOf(PhotoError);
  });

  it('reports a missing upload', async () => {
    await expect(processPhoto('originals/24CD0103/rep/none.jpg', 0)).rejects.toMatchObject({ code: 'missing' });
  });
});
