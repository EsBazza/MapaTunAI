'use client';

import { useEffect, useRef, useState } from 'react';
import { Satellite } from 'lucide-react';

/**
 * The picture at the top of a news card: the outlet's own, credited, or a
 * satellite view of the place (src/lib/news-photo.ts). Lazy, fixed 16:9 so nothing shifts while it loads, and gone
 * entirely if the route has no picture for this article.
 */
export function NewsPhoto({ src, alt, label, kind }: { src: string; alt: string; label: string; kind: 'outlet' | 'satellite' }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // An error before hydration fires no onError: catch it once mounted.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return null;
  return (
    <div className="relative -mx-4 -mt-4 mb-3 aspect-[16/9] overflow-hidden rounded-t-xl bg-navy-800">
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and cached by our route; next/image would re-encode it */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        width={640}
        height={360}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="size-full object-cover"
      />
      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-navy-900/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
        {kind === 'satellite' && <Satellite className="size-3" aria-hidden="true" />}
        {label}
      </span>
    </div>
  );
}
