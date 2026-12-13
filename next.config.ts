import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'prisma'],
  // The location resolver (src/lib/location/context.ts) reads these polygon
  // files with fs in the routes that ingest projects.
  outputFileTracingIncludes: {
    '/api/cron/sync': ['./public/geo/provinces.json', './public/geo/municities.json'],
    '/api/seed': ['./public/geo/provinces.json', './public/geo/municities.json'],
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;

