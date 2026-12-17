import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'prisma'],
  // The crowd-location rule reads province and city polygons from disk (src/lib/location/context.ts).
  outputFileTracingIncludes: {
    // Keys are globs: brackets are escaped so they match the [id] folder, not one letter.
    '/api/projects/\\[id\\]/location': ['./public/geo/provinces.json', './public/geo/municities.json'],
    // News pictures: province centres for articles about a whole province.
    '/api/news/\\[id\\]/photo': ['./public/geo/region_centroids.json', './public/geo/provinces.json'],
  },
  // Map data and hero media change only with a deploy. Let browsers reuse them for a
  // day instead of re-checking on every visit, and serve a stale copy while refreshing.
  async headers() {
    const cache = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];
    return [
      { source: '/geo/:path*', headers: cache },
      { source: '/hero/:path*', headers: cache },
    ];
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

