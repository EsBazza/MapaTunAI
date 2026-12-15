import { describe, expect, it } from 'vitest';
import { DICTIONARIES } from './dictionaries';
import { chipLabel, noticeText, statusLabel } from './terms';

const fil = DICTIONARIES.fil.terms;
const en = DICTIONARIES.en.terms;

describe('search chips in Filipino', () => {
  it('translates the words, never the place names', () => {
    expect(chipLabel(fil, { kind: 'place', label: 'Cebu (province)' })).toBe('Cebu (probinsiya)');
    expect(chipLabel(fil, { kind: 'place', label: 'San Jose (10 towns)' })).toBe('San Jose (10 bayan)');
    expect(chipLabel(fil, { kind: 'place', label: 'Region XI (Davao Region)' })).toBe('Region XI (Davao Region)');
    expect(chipLabel(fil, { kind: 'category', label: 'Bridges' })).toBe('Tulay');
    expect(chipLabel(fil, { kind: 'year', label: 'Year 2024' })).toBe('Taong 2024');
    expect(chipLabel(fil, { kind: 'contract', label: 'Contract 24CD0103' })).toBe('Kontrata 24CD0103');
  });
  it('leaves English as the API sends it', () => {
    expect(chipLabel(en, { kind: 'place', label: 'Cebu (province)' })).toBe('Cebu (province)');
    expect(chipLabel(en, { kind: 'category', label: 'Bridges' })).toBe('Bridges');
  });
  it('matches notices by subject', () => {
    expect(noticeText(fil, 'DPWH doesn’t publish target dates yet, so …')).toBe(fil.notices.late);
  });
  it('keeps unknown statuses as published', () => {
    expect(statusLabel(fil, 'On-Going')).toBe('Ginagawa');
    expect(statusLabel(fil, 'Something New')).toBe('Something New');
  });
});

describe('dictionary English matches the shared wording', () => {
  it('location notes are the same as locationNote()', async () => {
    const { locationNote } = await import('@/lib/location/display');
    for (const [quality, text] of Object.entries(en.locationNotes)) {
      expect(text).toBe(locationNote(quality as Parameters<typeof locationNote>[0]));
    }
  });
});
