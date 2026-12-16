'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MapPin, Search, X } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { shortRegion, type ProjectLocation } from '@/lib/location';
import { useDict } from '@/i18n/client';
import type { MapDict } from '@/i18n/dictionaries/map';
import { categoryInfo } from '../lib/pin-icons';

interface SearchProjectResult {
  id: string;
  name: string;
  budgetPHP?: number;
  progress?: number;
  gpsLat?: number | null;
  gpsLng?: number | null;
  category?: string;
  /** The saved location (src/lib/location) */
  location?: Pick<ProjectLocation, 'province' | 'region' | 'exactPin' | 'approximate' | 'label'>;
  contractorRaw?: string | null;
}

/** Bolds the first part of the name that matches the search. */
function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = query.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
  const lower = text.toLowerCase();
  let at = -1;
  let len = 0;
  for (const t of tokens) {
    const i = lower.indexOf(t);
    if (i !== -1 && (at === -1 || i < at)) {
      at = i;
      len = t.length;
    }
  }
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-accent-100 px-0.5 text-ink">{text.slice(at, at + len)}</mark>
      {text.slice(at + len)}
    </>
  );
}

function placeOf(item: SearchProjectResult, t: MapDict['panel']): string {
  const loc = item.location;
  if (!loc?.province) return loc?.label ?? t.noLocation;
  const region = loc.region ? shortRegion(loc.region) : '';
  const place = region && region !== loc.province ? `${loc.province}, ${region}` : loc.province;
  return loc.approximate ? `${place}${t.approximate}` : place;
}

export interface MapSearchProps {
  onFlyToLocation?: (coords: [number, number], zoom?: number) => void;
  onSelectProject?: (projectId: string) => void;
  /** Select a search result on the map: fly there and highlight its pin */
  onFocusProject?: (projectId: string, coords: [number, number]) => void;
}

/** The map's project search box, with a dropdown of up to 6 matches. */
export default function MapSearch({ onFlyToLocation, onSelectProject, onFocusProject }: MapSearchProps) {
  const dict = useDict();
  const t = dict.map.panel;
  const [searchQuery, setSearchQuery] = useState('');
  // Results remember the query they answer, so a slow reply never shows for a newer query
  const [searchState, setSearchState] = useState<{ q: string; items: SearchProjectResult[] }>({ q: '', items: [] });
  const trimmedQuery = searchQuery.trim();
  const searchActive = trimmedQuery.length >= 2;
  const searchResults = searchActive && searchState.q === trimmedQuery ? searchState.items : [];
  const isSearching = searchActive && searchState.q !== trimmedQuery;
  const noResults = searchActive && !isSearching && searchResults.length === 0;
  const [showDropdown, setShowDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (trimmedQuery.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/projects?q=${encodeURIComponent(trimmedQuery)}&limit=6`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled) return;
          const items = Array.isArray(data?.projects) ? (data.projects as SearchProjectResult[]) : [];
          setSearchState({ q: trimmedQuery, items });
        })
        .catch((err) => {
          console.error(err);
          if (!cancelled) setSearchState({ q: trimmedQuery, items: [] });
        });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (p: SearchProjectResult) => {
    setShowDropdown(false);
    setSearchQuery(p.name);
    const realSpot = Boolean(p.location?.exactPin && p.gpsLng && p.gpsLat);
    if (realSpot && onFocusProject) {
      onFocusProject(p.id, [p.gpsLng as number, p.gpsLat as number]);
    } else if (realSpot && onFlyToLocation) {
      onFlyToLocation([p.gpsLng as number, p.gpsLat as number], 16);
    } else {
      // No real map location: the project page is more useful than a wrong spot
      onSelectProject?.(p.id);
    }
  };

  return (
    <div ref={searchContainerRef} data-guide="map-search" className="relative min-w-0 flex-1">
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-subtle">
          {isSearching ? (
            <LoaderCircle className="size-4 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
        </span>
        <input
          type="text"
          inputMode="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowDropdown(false);
          }}
          aria-label={t.searchLabel}
          placeholder={t.searchPlaceholder}
          enterKeyHint="search"
          autoComplete="off"
          className="min-h-11 w-full rounded-lg border border-line-strong bg-surface py-2 pl-9 pr-10 text-base text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowDropdown(false);
            }}
            aria-label={t.clear}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-subtle hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (searchResults.length > 0 || noResults) && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-[min(24rem,60dvh)] divide-y divide-line overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface shadow-[var(--shadow-float)]">
          {noResults && <p className="p-3 text-sm text-ink-muted">{t.noResults(trimmedQuery)}</p>}
          {searchResults.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectResult(item)}
              className="flex w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">
                  <Highlight text={item.name} query={trimmedQuery} />
                </span>
                {item.budgetPHP !== undefined && (
                  <span className="tabular shrink-0 text-sm font-semibold text-ink">{formatCurrency(item.budgetPHP)}</span>
                )}
              </span>
              <span className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="size-3 shrink-0" aria-hidden="true" />
                  <span className={`truncate ${item.location?.province ? '' : 'italic'}`}>{placeOf(item, t)}</span>
                  {item.category && <span className="hidden shrink-0 sm:inline">· {dict.map.category[categoryInfo(item.category).key]}</span>}
                </span>
                <span className="shrink-0 font-mono">{item.id}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
