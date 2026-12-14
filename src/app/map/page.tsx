'use client';

import dynamic from 'next/dynamic';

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
  return <MapView />;
}
