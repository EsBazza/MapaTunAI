import { describe, expect, it } from 'vitest';
import { alternatesFor, localize, stripLang } from './config';

describe('localize', () => {
  it('keeps English URLs as they are', () => {
    expect(localize('en', '/map')).toBe('/map');
    expect(localize('en', '/')).toBe('/');
    expect(localize('en', '/fil/map')).toBe('/map');
  });
  it('puts Filipino pages under /fil', () => {
    expect(localize('fil', '/')).toBe('/fil');
    expect(localize('fil', '/map?near=1')).toBe('/fil/map?near=1');
    expect(localize('fil', '/?q=x')).toBe('/fil?q=x');
    expect(localize('fil', '/fil/search')).toBe('/fil/search');
    expect(localize('fil', '/en/search')).toBe('/fil/search');
  });
  it('never touches files, API routes or other sites', () => {
    expect(localize('fil', '/api/projects')).toBe('/api/projects');
    expect(localize('fil', '/geo/points.bin.gz')).toBe('/geo/points.bin.gz');
    expect(localize('fil', 'https://example.com/')).toBe('https://example.com/');
    expect(localize('fil', '#community')).toBe('#community');
  });
  it('does not mistake words that start like a language for one', () => {
    expect(localize('fil', '/filipino')).toBe('/fil/filipino');
    expect(stripLang('/english').lang).toBeNull();
  });
});

describe('stripLang', () => {
  it('splits the language from the path', () => {
    expect(stripLang('/fil')).toEqual({ lang: 'fil', path: '/' });
    expect(stripLang('/fil/projects/24CD0103')).toEqual({ lang: 'fil', path: '/projects/24CD0103' });
    expect(stripLang('/en/map')).toEqual({ lang: 'en', path: '/map' });
    expect(stripLang('/map')).toEqual({ lang: null, path: '/map' });
  });
});

describe('alternatesFor', () => {
  it('lists both languages, English as the default', () => {
    expect(alternatesFor('fil', '/areas')).toEqual({
      canonical: '/fil/areas',
      languages: { en: '/areas', fil: '/fil/areas', 'x-default': '/areas' },
    });
  });
});
