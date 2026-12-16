'use client';

import { useEffect, useRef } from 'react';
import { upload, uploadPresigned } from '@vercel/blob/client';
import { Camera, Loader2, RotateCw, X } from 'lucide-react';
import {
  ALLOWED_PHOTO_TYPES,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  locationPhotoPathname,
  originalPhotoPathname,
  type UploadKind,
} from '@/lib/reports/constants';
import type { ReportFlowStrings } from './strings';

export interface PhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  /** waiting: kept on this device until the phone number is verified, then sent. */
  status: 'waiting' | 'uploading' | 'done' | 'error';
  progress: number;
  pathname?: string;
}

/**
 * Frees the photos' preview images when the whole flow closes (not when its
 * photo step does: the photos come back on Back, or after the phone check).
 */
export function useFreePhotoPreviews(photos: PhotoItem[]) {
  const ref = useRef(photos);
  useEffect(() => {
    ref.current = photos;
  }, [photos]);
  useEffect(() => () => ref.current.forEach((p) => URL.revokeObjectURL(p.previewUrl)), []);
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

let uploadModePromise: Promise<'client-token' | 'presigned' | null> | null = null;
function getUploadMode() {
  uploadModePromise ??= fetch('/api/reports/upload', { cache: 'no-store' })
    .then((r) => r.json())
    .then((j: { mode?: 'client-token' | 'presigned' | null }) => j.mode ?? null)
    .catch(() => {
      uploadModePromise = null;
      return null;
    });
  return uploadModePromise;
}

interface PhotosStepProps {
  t: ReportFlowStrings;
  projectId: string;
  /** Null until the phone number is verified: photos wait on the device until then. */
  reporterId: string | null;
  photos: PhotoItem[];
  setPhotos: (update: (prev: PhotoItem[]) => PhotoItem[]) => void;
  onError: (message: string | null) => void;
  /** "location": the one photo for "help find this project" (default: report photos). */
  kind?: UploadKind;
  max?: number;
  title?: string;
  body?: string;
}

export default function PhotosStep({
  t,
  projectId,
  reporterId,
  photos,
  setPhotos,
  onError,
  kind = 'report',
  max = MAX_PHOTOS,
  title = t.photosTitle,
  body = t.photosBody,
}: PhotosStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const patch = (id: string, change: Partial<PhotoItem>) =>
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...change } : p)));

  const started = useRef(new Set<string>());
  const startUpload = async (item: PhotoItem) => {
    if (!reporterId) return;
    started.current.add(item.id);
    patch(item.id, { status: 'uploading', progress: 0 });
    try {
      const mode = await getUploadMode();
      if (!mode) throw new Error('uploads unavailable');
      const toPath = kind === 'location' ? locationPhotoPathname : originalPhotoPathname;
      const pathname = toPath(projectId, reporterId, crypto.randomUUID(), EXT[item.file.type]);
      const options = {
        access: 'private' as const,
        handleUploadUrl: '/api/reports/upload',
        contentType: item.file.type,
        onUploadProgress: ({ percentage }: { percentage: number }) => patch(item.id, { progress: Math.round(percentage) }),
      };
      const res = mode === 'client-token' ? await upload(pathname, item.file, options) : await uploadPresigned(pathname, item.file, options);
      patch(item.id, { status: 'done', progress: 100, pathname: res.pathname });
    } catch (err) {
      console.warn('[report] photo upload failed:', err instanceof Error ? err.message : err);
      patch(item.id, { status: 'error' });
    }
  };

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    onError(null);
    const room = max - photos.length;
    const list = Array.from(files);
    if (list.length > room) onError(t.photoLimit);
    const accepted: PhotoItem[] = [];
    for (const file of list.slice(0, Math.max(0, room))) {
      if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) {
        onError(t.photoWrongType);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        onError(t.photoTooBig);
        continue;
      }
      accepted.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file), status: reporterId ? 'uploading' : 'waiting', progress: 0 });
    }
    if (accepted.length === 0) return;
    setPhotos((prev) => [...prev, ...accepted]);
    accepted.forEach((item) => void startUpload(item));
  };

  // Verified now (or already): send the photos that were waiting on this device.
  useEffect(() => {
    if (!reporterId) return;
    for (const p of photos) if (p.status === 'waiting' && !started.current.has(p.id)) void startUpload(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run when verification arrives
  }, [reporterId]);

  const remove = (item: PhotoItem) => {
    URL.revokeObjectURL(item.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.id !== item.id));
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        <p className="mt-1 text-sm text-ink-muted">{body}</p>
      </div>

      <ul className="grid grid-cols-2 gap-3" aria-live="polite">
        {photos.map((p) => (
          <li key={p.id} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-sunken">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
            {p.status === 'uploading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-scrim/60 text-xs font-semibold text-white">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>{t.uploading(p.progress)}</span>
                <div className="h-1 w-3/4 overflow-hidden rounded-full bg-white/30">
                  <div className="h-full bg-amber transition-[width] duration-200" style={{ width: `${p.progress}%` }} />
                </div>
              </div>
            )}
            {p.status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-signal/75 text-xs font-semibold text-on-fill">
                <span>{t.uploadFailed}</span>
                <button
                  type="button"
                  onClick={() => void startUpload(p)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface px-3 text-signal"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> {t.retry}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => remove(p)}
              aria-label={t.remove}
              className="absolute right-1 top-1 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}

        {photos.length < max && (
          <li>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface text-sm font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-50"
            >
              <Camera className="h-6 w-6" aria-hidden="true" />
              <span>{photos.length === 0 ? t.takePhoto : t.addPhoto}</span>
              <span className="text-xs font-normal text-ink-subtle">
                {photos.length}/{max}
              </span>
            </button>
          </li>
        )}
      </ul>

      {photos.length < max && (
        // Phones: a direct way to the rear camera, next to the picker above.
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          className="hidden min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-sunken pointer-coarse:inline-flex"
        >
          <Camera className="h-4 w-4 text-accent" aria-hidden="true" /> {t.openCamera}
        </button>
      )}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_PHOTO_TYPES.join(',')}
        multiple={max > 1}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
