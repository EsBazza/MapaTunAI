import fs from 'fs';
import path from 'path';

function normLocation(name: string) {
  return name
    .toLowerCase()
    .replace(/^city of\s+/i, '')
    .replace(/\s+city$/i, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

type Props = Record<string, string | number | null | undefined>;
type Coords = number[] | Coords[];
interface GeoFeature {
  type?: string;
  properties?: Props;
  geometry?: { coordinates?: Coords } | null;
}
interface FeatureCollection {
  type?: string;
  features?: GeoFeature[];
}

/**
 * Barangay borders per city/town (faeldon/philippines-json-maps), pinned to one commit:
 * the repo moved its 2023/ folder to latest/, and every lookup on master/2023 has
 * answered 404 since, so the map showed no barangays.
 */
const BARANGAY_SOURCE =
  'https://raw.githubusercontent.com/faeldon/philippines-json-maps/c723de5be61a2445cb1494d4f8c00ec211a30601/latest/geojson/municities/medres';

/** PSGC codes are 9 or 10 digits; anything else must never reach a file path. */
const PSGC_RE = /^\d{9,10}$/;

function getBBox(geometry: GeoFeature['geometry']) {
  if (!geometry || !geometry.coordinates) return null;
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  function traverse(coords: Coords) {
    if (typeof coords[0] === 'number') {
      const [lng, lat] = coords as number[];
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    } else {
      for (const c of coords as Coords[]) traverse(c);
    }
  }
  traverse(geometry.coordinates);
  if (!isFinite(minLng) || !isFinite(minLat)) return null;
  return [
    [+minLng.toFixed(5), +minLat.toFixed(5)],
    [+maxLng.toFixed(5), +maxLat.toFixed(5)],
  ] as [[number, number], [number, number]];
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const cityFile = searchParams.get('cityFile') || searchParams.get('file');
    const municipality = searchParams.get('municipality') || '';
    const province = searchParams.get('province') || '';
    const cityPsgcParam = searchParams.get('cityPsgc') || '';
    const cityPsgc = PSGC_RE.test(cityPsgcParam) ? cityPsgcParam : '';

    const geoDir = path.join(process.cwd(), 'public', 'geo');
    const lookupPath = path.join(geoDir, '2023', 'muni_lookup.json');
    const muniPath = path.join(geoDir, 'municities.json');
    const provPath = path.join(geoDir, 'provinces.json');

    let muniPsgc = cityPsgc;
    let bgyData: FeatureCollection | null = null;

    // 1. If municipality and province provided, resolve exact province PSGC and match in municities.json
    if (!muniPsgc && municipality && province && fs.existsSync(provPath) && fs.existsSync(muniPath)) {
      try {
        const provData = JSON.parse(fs.readFileSync(provPath, 'utf8')) as FeatureCollection;
        const normProv = normLocation(province);
        const provName = (f: GeoFeature) => normLocation(String(f.properties?.province_name || f.properties?.name || ''));
        // An exact name wins: "Samar" must not stop at "Eastern Samar" or "Northern Samar".
        const pFeat =
          (provData.features ?? []).find((f) => provName(f) === normProv) ??
          (provData.features ?? []).find((f) => {
            const pName = provName(f);
            return pName !== '' && (pName.includes(normProv) || normProv.includes(pName));
          });

        if (pFeat) {
          const targetProvPsgc = pFeat.properties?.adm2_psgc;
          const muniData = JSON.parse(fs.readFileSync(muniPath, 'utf8')) as FeatureCollection;
          const normMuni = normLocation(municipality);

          const matchedMuni = (muniData.features ?? []).find((f) => {
            const pPsgc = f.properties?.adm2_psgc || f.properties?.provincePsgc;
            if (String(pPsgc) !== String(targetProvPsgc)) return false;
            const mName = normLocation(String(f.properties?.name || f.properties?.adm3_en || f.properties?.city_name || ''));
            return mName === normMuni;
          });

          if (matchedMuni?.properties?.adm3_psgc) {
            muniPsgc = String(matchedMuni.properties.adm3_psgc);
          }
        }
      } catch (e) {
        console.warn('Province disambiguation lookup error:', e);
      }
    }

    // 2. Fallback to muni_lookup.json if muniPsgc not resolved yet
    if (!muniPsgc && fs.existsSync(lookupPath)) {
      const lookup = JSON.parse(fs.readFileSync(lookupPath, 'utf8'));
      
      // If a municipality name is passed explicitly
      if (municipality) {
        const query = municipality.toLowerCase().trim();
        if (lookup[query]) muniPsgc = lookup[query].psgc;
      }
      
      // If we only have cityFile (e.g., from old drill-down), try to extract name
      if (!muniPsgc && cityFile) {
        const parts = cityFile.replace('.any.geo.json', '').replace('.geo.json', '').split('.');
        const muniPart = parts[parts.length - 1]; // e.g. "akbar"
        if (muniPart) {
           const query = muniPart.replace(/-/g, ' ').toLowerCase().trim();
           if (lookup[query]) muniPsgc = lookup[query].psgc;
           else {
             // Try to find any matching key
             const keys = Object.keys(lookup);
             for (const k of keys) {
               if (k === query || k.includes(query) || query.includes(k)) {
                 muniPsgc = lookup[k].psgc;
                 break;
               }
             }
           }
        }
      }
    }

    if (muniPsgc && PSGC_RE.test(muniPsgc)) {
      const bgyCache = path.join(geoDir, '2023', 'municities', `${muniPsgc}.json`);
      if (fs.existsSync(bgyCache)) {
        bgyData = JSON.parse(fs.readFileSync(bgyCache, 'utf8'));
      } else {
        try {
          const res = await fetch(`${BARANGAY_SOURCE}/bgysubmuns-municity-${muniPsgc}.0.01.json`);
          if (res.ok) {
            bgyData = (await res.json()) as FeatureCollection;
            // Best-effort local cache; the deployed file system is read-only.
            try {
              const dir = path.dirname(bgyCache);
              if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
              fs.writeFileSync(bgyCache, JSON.stringify(bgyData));
            } catch {}
          }
        } catch {}
      }
    }

    // Fallback: check raw_barangay for HUCs or municipalities not in 2023 Faeldon
    if (!bgyData || !bgyData.features || bgyData.features.length === 0) {
      const rawBgyDir = path.join(geoDir, 'raw_barangay');
      if (fs.existsSync(rawBgyDir)) {
        let prefix = (cityFile || '').replace('.any.geo.json', '').replace('.geo.json', '');
        if (!prefix && municipality) {
          const rawCityDir = path.join(geoDir, 'raw_city');
          if (fs.existsSync(rawCityDir)) {
            const mClean = municipality
              .toLowerCase()
              .replace(/-/g, ' ')
              .replace(/^city of\s+/i, '')
              .replace(/\s+city$/i, '')
              .replace(/[^a-z0-9]/g, '')
              .trim();
            const cFiles = fs.readdirSync(rawCityDir);
            const found = cFiles.find((f) => {
              const base = f.replace('.any.geo.json', '').replace('.geo.json', '');
              const parts = base.split('.');
              const last = (parts[parts.length - 1] || '')
                .replace(/-/g, ' ')
                .replace(/^city of\s+/i, '')
                .replace(/\s+city$/i, '')
                .replace(/[^a-z0-9]/g, '')
                .trim();
              return last === mClean;
            });
            if (found) prefix = found.replace('.any.geo.json', '').replace('.geo.json', '');
          }
        }

        if (prefix) {
          const allBgy = fs.readdirSync(rawBgyDir).filter((f) => f.startsWith(prefix));
          if (allBgy.length > 0) {
            const feats = allBgy
              .map((f): GeoFeature | null => {
                try {
                  const d = JSON.parse(fs.readFileSync(path.join(rawBgyDir, f), 'utf8')) as GeoFeature;
                  return {
                    ...d,
                    properties: {
                      ...d.properties,
                      adm4_en: d.properties?.barangay_name || d.properties?.name,
                      adm4_psgc: d.properties?.barangay_id,
                    },
                  };
                } catch {
                  return null;
                }
              })
              .filter((f): f is GeoFeature => f !== null);

            bgyData = {
              type: 'FeatureCollection',
              features: feats,
            };
          }
        }
      }
    }

    if (!bgyData || !bgyData.features) {
      return Response.json({ barangays: [], total: 0 });
    }

    const barangays = bgyData.features.map((f) => {
      const props = f.properties ?? {};
      const name = String(props.adm4_en || props.name || props.barangay_name || '');
      return {
        name,
        psgcCode: props.adm4_psgc || props.barangay_id,
        bounds: getBBox(f.geometry),
      };
    });

    // Sort alphabetically
    barangays.sort((a, b) => a.name.localeCompare(b.name));

    return Response.json(
      { barangays, geojson: bgyData, total: barangays.length },
      {
        headers: {
          'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
      },
    );
  } catch (error) {
    console.error('Error fetching barangays:', error);
    return Response.json({ error: 'Failed to fetch barangays' }, { status: 500 });
  }
}
