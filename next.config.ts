import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'prisma'],
  // The crowd-location rule reads province and city polygons from disk (src/lib/location/context.ts).
  outputFileTracingIncludes: {
    // Keys are globs: brackets are escaped so they match the [id] folder, not one letter.
    '/api/projects/\\[id\\]/location': ['./public/geo/provinces.json', './public/geo/municities.json'],
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

