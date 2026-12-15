import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { EXACT_PIN_IN } from '@/lib/location/sql';
import { jsonError } from '@/lib/api';

const DEFAULT_RADIUS_KM = 5;
const MAX_RADIUS_KM = 50;

function coord(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const lat = coord(searchParams.get('lat'), -90, 90);
    const lng = coord(searchParams.get('lng'), -180, 180);
    if (lat === null || lng === null) {
      return jsonError(400, 'lat and lng are required and must be valid coordinates.');
    }

    const requestedRadius = Number(searchParams.get('radius') ?? DEFAULT_RADIUS_KM);
    const radius = Number.isFinite(requestedRadius)
      ? Math.min(Math.max(requestedRadius, 0.1), MAX_RADIUS_KM)
      : DEFAULT_RADIUS_KM;

    // Bounding Box Pre-Filter: drastically speeds up queries on large datasets (240k+ rows)
    const latDelta = (radius + 2) / 110.574;
    const lngDelta = (radius + 2) / (111.32 * Math.cos((lat * Math.PI) / 180));
    const minLat = lat - latDelta;
    const maxLat = lat + latDelta;
    const minLng = lng - lngDelta;
    const maxLng = lng + lngDelta;

    // Haversine formula with bounding box pre-filter.
    // Only exact pins (src/lib/location): projects parked on the import's
    // placeholder point have no real location and must never show up as "near" anyone.
    const projects = await prisma.$queryRaw`
      SELECT
        p.*,
        CAST(
          6371 * acos(
            LEAST(1.0, GREATEST(-1.0,
              cos(radians(${lat})) * cos(radians(p."gpsLat")) *
              cos(radians(p."gpsLng") - radians(${lng})) +
              sin(radians(${lat})) * sin(radians(p."gpsLat"))
            ))
          ) AS FLOAT
        ) AS distance
      FROM "Project" p
      WHERE
        p."gpsLat" BETWEEN ${minLat} AND ${maxLat}
        AND p."gpsLng" BETWEEN ${minLng} AND ${maxLng}
        AND p."locationQuality" ${EXACT_PIN_IN}
        AND (
          6371 * acos(
            LEAST(1.0, GREATEST(-1.0,
              cos(radians(${lat})) * cos(radians(p."gpsLat")) *
              cos(radians(p."gpsLng") - radians(${lng})) +
              sin(radians(${lat})) * sin(radians(p."gpsLat"))
            ))
          )
        ) <= ${radius}
      ORDER BY distance ASC
      LIMIT 200
    `;

    return Response.json({ projects, radiusKm: radius });
  } catch (error) {
    console.error('Error fetching nearby projects:', error);
    return Response.json(
      { error: 'Failed to fetch nearby projects' },
      { status: 500 }
    );
  }
}
