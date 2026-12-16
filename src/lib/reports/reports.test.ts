import { describe, expect, it } from 'vitest';
import { distanceBand, locationPhotoPathname, parseOriginalPathname, parseUploadPathname, originalPhotoPathname } from './constants';
import { submitReportSchema } from './validate';
import { coerceTriage } from './triage';
import { photoFlags } from './checks';
import { computeRiskScore } from '@/lib/anomaly-flags';
import { reportShowsWork } from './public';

const UUID = '123e4567-e89b-42d3-a456-426614174000';
const REPORTER = 'cmabc1234567890xyz';
const photo = (projectId = '24CD0103') => originalPhotoPathname(projectId, REPORTER, UUID, 'jpg');

const base = {
  projectId: '24CD0103',
  kind: 'PROBLEM',
  issueTypes: ['NO_WORK'],
  comment: 'Nobody has worked on this road for months.',
  userLat: 14.6,
  userLng: 121.0,
  photos: [photo()],
};

describe('upload pathnames', () => {
  it('round-trips and rejects anything else', () => {
    expect(parseOriginalPathname(photo())).toEqual({ projectId: '24CD0103', reporterId: REPORTER, ext: 'jpg' });
    expect(parseOriginalPathname('originals/24CD0103/x/../../secret.jpg')).toBeNull();
    expect(parseOriginalPathname(`public/${UUID}.jpg`)).toBeNull();
    expect(parseOriginalPathname(photo().replace('.jpg', '.svg'))).toBeNull();
  });
});

describe('submitReportSchema', () => {
  it('accepts a valid problem report and trims the comment', () => {
    const r = submitReportSchema.safeParse({ ...base, comment: '  ' + base.comment + '  ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.comment).toBe(base.comment);
  });

  it('accepts a report with photos and no written comment', () => {
    const r = submitReportSchema.safeParse({ ...base, comment: '   ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.comment).toBe('');
    expect(submitReportSchema.safeParse({ ...base, comment: undefined }).success).toBe(true);
  });

  it.each([
    ['problem without issues', { issueTypes: [] }],
    ['problem with a rating', { rating: 2 }],
    ['unknown issue', { issueTypes: ['FINISHED_OK'] }],
    ['duplicate issue', { issueTypes: ['NO_WORK', 'NO_WORK'] }],
    ['an over-long comment', { comment: 'x'.repeat(2001) }],
    ['no photos', { photos: [] }],
    ['five photos', { photos: Array(5).fill(photo()) }],
    ['photo for another project', { photos: [photo('99ZZ9999')] }],
    ['duplicate photo', { photos: [photo(), photo()] }],
    ['bad latitude', { userLat: 123 }],
  ])('rejects %s', (_label, patch) => {
    expect(submitReportSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });

  it('requires a rating for checks', () => {
    const check = { ...base, kind: 'CHECK', issueTypes: ['FINISHED_OK'] };
    expect(submitReportSchema.safeParse(check).success).toBe(false);
    expect(submitReportSchema.safeParse({ ...check, rating: 4 }).success).toBe(true);
  });
});

describe('triage', () => {
  it('coerces model output into safe values', () => {
    expect(coerceTriage({ severity: 'high', rationale: ' Bridge deck cracked. ', flags: ['spam', 'nonsense'], photoShowsSite: 'yes' })).toEqual({
      severity: 'high',
      rationale: 'Bridge deck cracked.',
      flags: ['spam'],
    });
    expect(coerceTriage(null)).toEqual({ severity: 'medium', rationale: 'No explanation given.', flags: [] });
    expect(coerceTriage({ severity: 'apocalyptic', flags: 'spam', photoShowsSite: 'no' }).flags).toEqual(['photo_unrelated']);
  });
});

describe('photo checks', () => {
  const now = new Date('2026-12-13T00:00:00Z');
  const site = { projectLat: 14.6, projectLng: 121.0, now };

  it('flags reuse, far-away camera GPS and old photos; ignores missing EXIF', () => {
    expect(photoFlags({ ...site, reusedElsewhere: false, photos: [{ exifLat: null, exifLng: null, exifTakenAt: null }] })).toEqual([]);
    expect(photoFlags({ ...site, reusedElsewhere: true, photos: [] })).toEqual(['photo_reused']);
    expect(
      photoFlags({ ...site, reusedElsewhere: false, photos: [{ exifLat: 10.3, exifLng: 123.9, exifTakenAt: null }] })
    ).toEqual(['photo_location_mismatch']);
    expect(
      photoFlags({ ...site, reusedElsewhere: false, photos: [{ exifLat: 14.61, exifLng: 121.0, exifTakenAt: new Date('2025-01-01') }] })
    ).toEqual(['photo_old']);
  });
});

describe('reportShowsWork', () => {
  const r = (o: Partial<Parameters<typeof reportShowsWork>[0]> = {}) => ({ progressEstimate: null, workersSeen: null, issueTypes: [], ...o });
  it('counts reports that saw work begin', () => {
    expect(reportShowsWork(r({ progressEstimate: 20 }))).toBe(true);
    expect(reportShowsWork(r({ workersSeen: true }))).toBe(true);
    expect(reportShowsWork(r({ issueTypes: ['WORK_ONGOING'] }))).toBe(true);
    expect(reportShowsWork(r({ issueTypes: ['POOR_QUALITY'] }))).toBe(true);
  });
  it('does not count reports that say nothing is happening', () => {
    expect(reportShowsWork(r({ issueTypes: ['NO_WORK'] }))).toBe(false);
    expect(reportShowsWork(r({ issueTypes: ['ABANDONED'], progressEstimate: 0, workersSeen: false }))).toBe(false);
    expect(reportShowsWork(r())).toBe(false);
  });
});

describe('distanceBand', () => {
  it('never reveals the exact distance', () => {
    expect(distanceBand(0.4)).toBe('under_1km');
    expect(distanceBand(3)).toBe('1_to_5km');
    expect(distanceBand(14.9)).toBe('5_to_15km');
    expect(distanceBand(null)).toBeNull();
  });
});

describe('risk score with citizen reports', () => {
  const project = {
    budgetPHP: 100,
    amountPaid: 0,
    progress: 0,
    flagStalled: false,
    flagOverdue: false,
    flagNeverStarted: false,
    flagOverpaid: false,
    startDate: new Date('2026-01-01'),
  };
  it('adds up to 5 points for verified negative reports', () => {
    expect(computeRiskScore(project)).toBe(0);
    expect(computeRiskScore({ ...project, citizenReports: [{ kind: 'PROBLEM', rating: null, aiSeverity: 'critical' }] })).toBe(2);
    expect(computeRiskScore({ ...project, citizenReports: [{ kind: 'PROBLEM', rating: null, aiSeverity: 'low' }] })).toBe(0);
    const many = Array(5).fill({ kind: 'CHECK', rating: 1, aiSeverity: null });
    expect(computeRiskScore({ ...project, citizenReports: many })).toBe(5);
  });
});

describe('parseUploadPathname', () => {
  const UUID2 = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const R = 'cmreporter0001';
  it('tells report photos from location photos', () => {
    expect(parseUploadPathname(originalPhotoPathname('24CD0103', R, UUID2, 'jpg'))).toEqual({
      kind: 'report', projectId: '24CD0103', reporterId: R, ext: 'jpg',
    });
    expect(parseUploadPathname(locationPhotoPathname('24CD0103', R, UUID2, 'png'))).toEqual({
      kind: 'location', projectId: '24CD0103', reporterId: R, ext: 'png',
    });
  });
  it('a location photo is never accepted as a report photo', () => {
    expect(parseOriginalPathname(locationPhotoPathname('24CD0103', R, UUID2, 'jpg'))).toBeNull();
  });
  it('rejects other shapes', () => {
    expect(parseUploadPathname(`proposals/24CD0103/${R}/../x.jpg`)).toBeNull();
    expect(parseUploadPathname(`public/${UUID2}.jpg`)).toBeNull();
  });
});
