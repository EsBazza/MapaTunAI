import type { AreaFeature } from '@/lib/geo-bounds';
import { normName, type BoundaryCollection, type BoundaryIndex } from './boundaries';

export type SelectionLevel = 'none' | 'region' | 'province' | 'city' | 'barangay';

export interface Selection {
  /** Level the user asked for */
  requested: SelectionLevel;
  /** Deepest level we could draw a border for */
  level: SelectionLevel;
  features: AreaFeature[];
  key: string;
}

/** What area is picked, and which border can we draw for it (the deepest one we have). */
export function selectArea(
  boundaryIndex: BoundaryIndex | null,
  barangayFc: BoundaryCollection | null,
  cityCodes: number[],
  drill: { region: string; province: string; municipality: string; barangay: string },
): Selection {
  const requested: SelectionLevel = drill.barangay
    ? 'barangay'
    : drill.municipality
      ? 'city'
      : drill.province
        ? 'province'
        : drill.region
          ? 'region'
          : 'none';
  const make = (level: SelectionLevel, features: AreaFeature[]): Selection => ({
    requested,
    level,
    features,
    key: `${level}:${features.map((f) => (f.properties as { psgcCode?: number }).psgcCode ?? '').join(',')}`,
  });

  if (!boundaryIndex || requested === 'none') return make('none', []);

  if (drill.barangay && barangayFc) {
    const target = normName(drill.barangay);
    const hit = barangayFc.features.find((f) => {
      const props = f.properties as Record<string, unknown>;
      return normName(String(props.adm4_en ?? props.name ?? props.barangay_name ?? '')) === target;
    });
    if (hit) return { ...make('barangay', [hit]), key: `barangay:${drill.municipality}:${target}` };
  }

  if (drill.municipality && cityCodes.length) {
    const features = boundaryIndex.features('city', cityCodes);
    if (features.length) return make('city', features);
  }

  if (drill.province) {
    const features = boundaryIndex.features('province', boundaryIndex.provinceCodes(drill.province, drill.region));
    if (features.length) return make('province', features);
  }

  if (drill.region) {
    const features = boundaryIndex.features('region', boundaryIndex.regionCodes(drill.region));
    if (features.length) return make('region', features);
  }

  return make('none', []);
}
