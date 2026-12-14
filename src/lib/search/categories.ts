/**
 * The kinds of work people search for, and how each is found in DPWH's
 * category labels. DPWH writes the same kind many ways ("Bridges",
 * "Bridges: Construction - Steel …", "Bridges, Roads"), so a kind is matched by
 * the words in the label, never by the exact label.
 */
export interface CategoryGroup {
  /** The value of the search page's "Type of work" filter (src/lib/constants.ts). */
  value: string;
  label: string;
  /** Category labels containing any of these (case ignored) are this kind. */
  contains: string[];
  /** What people type for it, in English and Filipino. */
  words: string[];
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  {
    value: 'Roads',
    label: 'Roads',
    contains: ['road'],
    words: ['road', 'roads', 'highway', 'highways', 'kalsada', 'kalye', 'daan', 'lansangan'],
  },
  {
    value: 'Bridges',
    label: 'Bridges',
    contains: ['bridge'],
    words: ['bridge', 'bridges', 'tulay'],
  },
  {
    value: 'Flood Control and Drainage',
    label: 'Flood control',
    contains: ['flood'],
    words: ['flood', 'floods', 'flooding', 'flood control', 'baha', 'pagbaha', 'dike', 'dikes', 'levee', 'seawall', 'revetment'],
  },
  {
    value: 'Buildings and Facilities',
    label: 'Buildings',
    contains: ['building', 'hospital'],
    words: ['building', 'buildings', 'gusali'],
  },
  {
    value: 'Water Provision and Storage',
    label: 'Water supply',
    contains: ['water provision', 'water supply'],
    words: ['water', 'water supply', 'water system', 'tubig', 'patubig'],
  },
];

export function categoryGroup(value: string): CategoryGroup | undefined {
  return CATEGORY_GROUPS.find((g) => g.value.toLowerCase() === value.toLowerCase());
}
