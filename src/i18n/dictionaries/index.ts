/**
 * All strings, by language. English is the source of truth: each section types
 * its Filipino copy with the English shape, so a missing translation fails tsc.
 * Proper names and DPWH data (project names, statuses, categories) stay as published.
 */
import common from './common';
import landing from './landing';
import terms from './terms';
import search from './search';
import contractors from './contractors';
import areas from './areas';
import data from './data';
import project from './project';
import map from './map';
import tour from './tour';

const SECTIONS = { common, landing, terms, search, contractors, areas, data, project, map, tour } as const;

type Sections = typeof SECTIONS;
export type Dictionary = { [K in keyof Sections]: Sections[K]['en'] };

function pick(lang: 'en' | 'fil'): Dictionary {
  return Object.fromEntries(Object.entries(SECTIONS).map(([k, v]) => [k, v[lang]])) as Dictionary;
}

export const DICTIONARIES = { en: pick('en'), fil: pick('fil') } as const;
