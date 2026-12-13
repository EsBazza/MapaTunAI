'use client';

import { useState, useEffect, useCallback } from 'react';
import { Loader2, X } from 'lucide-react';
import { isWithinReviewRadius, MAX_REVIEW_RADIUS_KM } from '@/lib/geo';
import { isPlaceholderCoords } from '@/lib/coords';

interface ReviewModalProps {
  projectId: string;
  projectName: string;
  projectLat?: number;
  projectLng?: number;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ReviewModal({
  projectId,
  projectName,
  projectLat,
  projectLng,
  isOpen,
  onClose,
  onSuccess,
}: ReviewModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [progressRating, setProgressRating] = useState<number>(80);
  const [qualityRating] = useState<number>(4);
  const [workersActive, setWorkersActive] = useState<boolean>(true);
  const [comment, setComment] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // GPS Geolocation State
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'granted' | 'denied' | 'unsupported'>('idle');
  const [geoError, setGeoError] = useState<string | null>(null);

  const requestGeolocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('unsupported');
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setGeoStatus('locating');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
        setGeoStatus('granted');
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setGeoStatus('denied');
        setGeoError(
          err.code === 1
            ? 'Location access was denied. Please enable location permissions in your browser to rate this project.'
            : 'Unable to acquire GPS location. Please check your device location settings.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        requestGeolocation();
        setErrorMsg(null);
        setPhotoUrl('');
        setPreviewUrl(null);
        setIsUploadingPhoto(false);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, requestGeolocation]);

  if (!isOpen) return null;

  // Handle Photo File Upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP, etc.).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 10MB limit. Please select a smaller photo.');
      return;
    }

    // Set immediate client-side preview
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);
    setIsUploadingPhoto(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.url) {
        setPhotoUrl(data.url);
      } else {
        setErrorMsg(data.error || 'Failed to upload photo. Please try again.');
        setPreviewUrl(null);
        setPhotoUrl('');
      }
    } catch (err: unknown) {
      console.error('Photo upload error:', err);
      setErrorMsg('Network error while uploading photo.');
      setPreviewUrl(null);
      setPhotoUrl('');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl('');
    setPreviewUrl(null);
    setIsUploadingPhoto(false);
  };

  // Calculate distance & 15km eligibility
  // Placeholder coordinates are not the real site, so distance to them means nothing.
  const hasProjectCoords = !isPlaceholderCoords(projectLat, projectLng);
  const hasUserCoords = userLat !== null && userLng !== null;

  const geoCheck =
    hasProjectCoords && hasUserCoords
      ? isWithinReviewRadius(userLat, userLng, projectLat as number, projectLng as number, MAX_REVIEW_RADIUS_KM)
      : null;

  const isEligibleByDistance = geoCheck ? geoCheck.isWithin : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!hasUserCoords) {
      setErrorMsg('GPS location is required to verify that you are within 15 km of the project site.');
      return;
    }

    if (!isEligibleByDistance) {
      setErrorMsg(
        `Distance restriction: You are ${geoCheck?.distanceKm} km away. Ratings are limited to within ${MAX_REVIEW_RADIUS_KM} km.`
      );
      return;
    }

    if (!comment.trim()) {
      setErrorMsg('Please enter your observations or feedback.');
      return;
    }

    if (!photoUrl.trim()) {
      setErrorMsg('A ground photo is required. Please attach a photo of the project site.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          rating,
          progressRating,
          qualityRating,
          workersActive,
          comment,
          photoUrl: photoUrl.trim(),
          userLat,
          userLng,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg(data.error || 'Your report could not be sent. Please try again.');
      }
    } catch (err: unknown) {
      setErrorMsg((err as Error).message || 'Your report could not be sent. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-xl overflow-y-auto max-h-[90vh]">
        <div className="flex items-start justify-between pb-3 border-b border-gray-100">
          <div>
            <p className="text-sm font-medium text-ink-muted">Report what you saw</p>
            <h3 className="text-base font-bold text-gray-900 line-clamp-1 mt-0.5">{projectName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-subtle transition-colors hover:bg-sunken hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* --- 15km Location Verification Status Banner -------------------- */}
        <div className="mt-3">
          {!hasProjectCoords && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-bold text-amber-800">This project&rsquo;s location is not confirmed</p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                The records don&rsquo;t say exactly where it is, so we can&rsquo;t check that you are near it. Reports are
                turned off for this project until its location is confirmed.
              </p>
            </div>
          )}

          {hasProjectCoords && geoStatus === 'locating' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-xs text-blue-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Checking that you are near the project (within 15 km)…</span>
              </div>
            </div>
          )}

          {geoStatus === 'granted' && geoCheck && (
            geoCheck.isWithin ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      <span>You&rsquo;re {geoCheck.distanceKm} km from the project</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      You are near this project, so you can send a report.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestGeolocation}
                  className="text-[10px] underline text-emerald-700 hover:text-emerald-900 shrink-0 font-medium"
                >
                  Refresh
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-950 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-rose-800">
                    <span>You&rsquo;re {geoCheck.distanceKm} km away, too far to report</span>
                  </div>
                  <button
                    type="button"
                    onClick={requestGeolocation}
                    className="text-[11px] font-bold text-rose-700 underline shrink-0 hover:text-rose-900"
                  >
                    Check again
                  </button>
                </div>
                <p className="text-[11px] text-rose-800 leading-relaxed">
                  To keep reports honest, only people within <strong>15 km</strong> of the project can send one.
                </p>
              </div>
            )
          )}

          {(geoStatus === 'denied' || geoStatus === 'unsupported') && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-amber-800">
                  <span>We need your location</span>
                </div>
                <button
                  type="button"
                  onClick={requestGeolocation}
                  className="rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-700 transition"
                >
                  Turn on location
                </button>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                {geoError || 'Please allow location access in your browser so we can check that you are within 15 km of this project.'}
              </p>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 font-medium border border-red-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* Overall Star Rating */}
          <div className="space-y-1.5 bg-gray-50 p-3 rounded-xl border border-gray-200">
            <span className="font-bold text-gray-700">Overall rating:</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`text-2xl transition-transform hover:scale-110 ${
                    star <= rating ? 'text-amber-500 font-bold' : 'text-gray-300'
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="font-extrabold text-sm text-gray-800 ml-2">
                {rating}.0 / 5.0
              </span>
            </div>
          </div>

          {/* Detailed Criteria */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
              <span className="font-medium text-gray-600">How much looks done?</span>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={progressRating}
                  onChange={(e) => setProgressRating(Number(e.target.value))}
                  className="w-full cursor-pointer accent-blue-600"
                />
                <span className="font-bold text-gray-900">{progressRating}%</span>
              </div>
            </div>

            <div className="space-y-1 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
              <span className="font-medium text-gray-600">Were people working?</span>
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setWorkersActive(true)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition ${
                    workersActive
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-700 border-gray-300'
                  }`}
                >
                  Yes, working
                </button>
                <button
                  type="button"
                  onClick={() => setWorkersActive(false)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition ${
                    !workersActive
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-gray-700 border-gray-300'
                  }`}
                >
                  No one working
                </button>
              </div>
            </div>
          </div>

          {/* Observations / Comment */}
          <div className="space-y-1">
            <label className="font-bold text-gray-700">What did you see?</label>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Example: The road is only half paved. No workers today. There is a big hole near the school."
              className="w-full rounded-xl border border-gray-300 p-2.5 text-xs text-gray-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Ground Photo Image Upload (required) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-gray-700">
                Photo of the site <span className="text-red-600" aria-hidden="true">*</span>
                <span className="sr-only">(required)</span>
              </label>
              {photoUrl && (
                <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  ✓ Photo Attached
                </span>
              )}
            </div>

            {previewUrl || photoUrl ? (
              <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-900 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl || photoUrl}
                  alt="Your photo of the site"
                  className="h-36 w-full object-cover"
                />
                {isUploadingPhoto && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-bold gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Uploading photo…
                  </div>
                )}
                <div className="absolute top-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={isUploadingPhoto}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black disabled:opacity-50"
                    aria-label="Remove photo"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <label
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50/80 p-4 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50/40 transition ${
                  isUploadingPhoto ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  aria-required="true"
                  className="hidden"
                />
                <svg className="h-6 w-6 text-gray-400 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="font-bold text-gray-800 text-xs">
                  {isUploadingPhoto ? 'Uploading photo…' : 'Tap to add a photo'}
                </span>
                <span className="text-[10px] text-gray-400 mt-0.5">
                  Required · JPG, PNG, WebP or camera capture (Max 10MB)
                </span>
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingPhoto || !isEligibleByDistance || !photoUrl}
              className="rounded-xl bg-navy px-5 py-2 text-xs font-bold text-white shadow hover:bg-amber hover:text-navy-950 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting
                ? 'Sending…'
                : isUploadingPhoto
                ? 'Uploading photo…'
                : !hasProjectCoords
                ? 'Location not confirmed'
                : !isEligibleByDistance
                ? 'You must be within 15 km'
                : !photoUrl
                ? 'Add a photo first'
                : 'Send Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
