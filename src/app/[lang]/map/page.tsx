'use client';

import dynamic from 'next/dynamic';
import ReactDOM from 'react-dom';
import { defaultStylePreloadUrl } from './lib/basemaps';

/**
 * mapbox-gl is the largest script on the site. Loading the map in its own chunk
 * keeps it out of the route's prefetch: the header's Map link no longer costs
 * every visitor ~470 KB of mobile data, only the people who open the map.
 */
const MapView = dynamic(() => import('./MapView'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-canvas" aria-busy="true" />,
});

export default function MapPage() {
  // Start these while the map's script downloads: the Mapbox connection, the small
  // overview of clusters the map draws first (useOverview) and the default map style.
  ReactDOM.preconnect('https://api.mapbox.com', { crossOrigin: 'anonymous' });
  ReactDOM.preload('/geo/overview.json', { as: 'fetch', crossOrigin: 'anonymous' });
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return <MapView />;
  const light = defaultStylePreloadUrl(token);
  const dark = defaultStylePreloadUrl(token, true);
  // The style depends on the theme, which only the browser knows. Client navigations
  // preload here; a full page load preloads from the inline script below, which runs as
  // the HTML is read (React leaves it as text/plain on the client).
  if (typeof document !== 'undefined') {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    ReactDOM.preload(isDark ? dark : light, { as: 'fetch', crossOrigin: 'anonymous' });
  }
  const preload =
    `(function(){var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";` +
    `l.href=document.documentElement.getAttribute("data-theme")==="dark"?${JSON.stringify(dark)}:${JSON.stringify(light)};` +
    `document.head.appendChild(l)})()`;
  return (
    <>
      <script
        type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: preload }}
      />
      <MapView />
    </>
  );
}
