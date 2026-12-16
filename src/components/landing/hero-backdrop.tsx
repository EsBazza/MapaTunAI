'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import { useDict } from '@/i18n/client';

/**
 * The home hero's backdrop: aerial footage of the August 2026 floods in Bulacan and
 * Pampanga (Radio Television Malacañang, public domain; a 9.5 s silent loop cut from
 * https://commons.wikimedia.org/wiki/File:Aerial_Inspection_of_Flood-Areas_Affected_in_Bulacan_and_Pampanga_-_President_Bongbong_Marcos_of_the_Philippines_-_24_August_2026.webm).
 *
 * Everyone gets the still frame first (an optimised image, so the page paints fast).
 * The video loads only on wide screens, when the visitor hasn't asked for less motion
 * or data saving and isn't on a 2G connection. It never plays off screen, and a button
 * pauses it for good (WCAG 2.2.2). Decorative: hidden from screen readers.
 */

const PAUSED_KEY = 'mapatunai:hero-video';
const PAUSED_EVENT = 'mapatunai:hero-video';
const MEDIA = ['(prefers-reduced-motion: reduce)', '(min-width: 768px)'];

type Connection = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (t: string, f: () => void) => void;
  removeEventListener?: (t: string, f: () => void) => void;
};
const connection = () => (navigator as Navigator & { connection?: Connection }).connection;

function subscribeAllowed(onChange: () => void) {
  const lists = MEDIA.map((q) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener('change', onChange));
  connection()?.addEventListener?.('change', onChange);
  return () => {
    lists.forEach((l) => l.removeEventListener('change', onChange));
    connection()?.removeEventListener?.('change', onChange);
  };
}

function videoAllowed() {
  const [reduce, wide] = MEDIA.map((q) => window.matchMedia(q).matches);
  const c = connection();
  return !reduce && wide && !c?.saveData && !/(^|-)2g$/.test(c?.effectiveType ?? '');
}

/** This page's choice; storage keeps it for the next visit when it can. */
let pausedNow: boolean | null = null;

function subscribePaused(onChange: () => void) {
  window.addEventListener(PAUSED_EVENT, onChange);
  return () => window.removeEventListener(PAUSED_EVENT, onChange);
}

function readPaused() {
  if (pausedNow !== null) return pausedNow;
  try {
    return localStorage.getItem(PAUSED_KEY) === 'paused';
  } catch {
    return false;
  }
}

function savePaused(paused: boolean) {
  pausedNow = paused;
  try {
    if (paused) localStorage.setItem(PAUSED_KEY, 'paused');
    else localStorage.removeItem(PAUSED_KEY);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(PAUSED_EVENT));
}

const useVideoAllowed = () => useSyncExternalStore(subscribeAllowed, videoAllowed, () => false);
const usePaused = () => useSyncExternalStore(subscribePaused, readPaused, () => false);

/** The photo, the video over it, and the navy wash that keeps the text readable. Fills the hero. */
export function HeroBackdrop() {
  const allowed = useVideoAllowed();
  const paused = usePaused();
  const [shown, setShown] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Play only while the hero is on screen and the visitor hasn't paused it.
  useEffect(() => {
    const video = videoRef.current;
    if (!allowed || !video) return;
    video.muted = true; // React sets `muted` late; autoplay needs it before play().
    let onScreen = true;
    const sync = () => {
      if (onScreen && !paused && !document.hidden) void video.play().catch(() => {});
      else video.pause();
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    io.observe(video);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [allowed, paused]);

  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <Image src="/hero/flood-poster.jpg" alt="" fill sizes="100vw" loading="eager" fetchPriority="high" className="object-cover" />
      {allowed && (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          poster="/hero/flood-poster.jpg"
          onPlaying={() => setShown(true)}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ease-out ${shown ? 'opacity-100' : 'opacity-0'}`}
        >
          <source src="/hero/flood.webm" type="video/webm" />
          <source src="/hero/flood.mp4" type="video/mp4" />
        </video>
      )}
      {/* Navy wash: deepest behind the text (left on wide screens, everywhere on phones) and along the bottom. */}
      <div className="absolute inset-0 bg-[rgb(1_20_56/0.72)] md:bg-[linear-gradient(90deg,rgb(1_20_56/0.9)_0%,rgb(1_20_56/0.78)_38%,rgb(1_20_56/0.3)_68%,rgb(1_20_56/0.12)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(0deg,rgb(1_20_56/0.88),transparent)]" />
    </div>
  );
}

/** Where the footage is from, and the pause button while it plays. */
export function HeroCredit({ className = '' }: { className?: string }) {
  const t = useDict().landing.hero;
  const allowed = useVideoAllowed();
  const paused = usePaused();
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-on-navy-subtle ${className}`}>
      <p>
        {t.credit}{' '}
        <a
          href="https://commons.wikimedia.org/wiki/File:Aerial_Inspection_of_Flood-Areas_Affected_in_Bulacan_and_Pampanga_-_President_Bongbong_Marcos_of_the_Philippines_-_24_August_2026.webm"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-white"
        >
          {t.source}
        </a>
      </p>
      {allowed && (
        <button
          type="button"
          onClick={() => savePaused(!paused)}
          aria-label={paused ? t.play : t.pause}
          title={paused ? t.play : t.pause}
          className="press inline-flex size-10 items-center justify-center rounded-full border border-white/35 text-white hover:border-white/70 hover:bg-white/10"
        >
          {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
