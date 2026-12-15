import { z } from 'zod';
import {
  CHECK_ISSUES,
  COMMENT_MAX,
  MAX_PHOTOS,
  MIN_PHOTOS,
  PROBLEM_ISSUES,
  parseOriginalPathname,
} from './constants';

const coord = (min: number, max: number) => z.number().finite().min(min).max(max);

export const submitReportSchema = z
  .object({
    projectId: z.string().regex(/^[A-Za-z0-9-]{3,32}$/),
    kind: z.enum(['PROBLEM', 'CHECK']),
    issueTypes: z.array(z.string()).max(6).default([]),
    rating: z.number().int().min(1).max(5).nullish(),
    progressEstimate: z.number().int().min(0).max(100).nullish(),
    workersSeen: z.boolean().nullish(),
    // Optional: the choices and the photos (at least one) carry the report.
    comment: z.string().trim().max(COMMENT_MAX).default(''),
    userLat: coord(-90, 90),
    userLng: coord(-180, 180),
    photos: z.array(z.string().max(200)).min(MIN_PHOTOS).max(MAX_PHOTOS),
  })
  .superRefine((r, ctx) => {
    const allowed: readonly string[] = r.kind === 'PROBLEM' ? PROBLEM_ISSUES : CHECK_ISSUES;
    const bad = r.issueTypes.filter((t) => !allowed.includes(t));
    if (bad.length) ctx.addIssue({ code: 'custom', path: ['issueTypes'], message: `Unknown issue type: ${bad[0]}` });
    if (new Set(r.issueTypes).size !== r.issueTypes.length) {
      ctx.addIssue({ code: 'custom', path: ['issueTypes'], message: 'Duplicate issue type.' });
    }
    if (r.kind === 'PROBLEM' && r.issueTypes.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['issueTypes'], message: 'Pick at least one problem.' });
    }
    if (r.kind === 'CHECK' && r.rating == null) {
      ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Give a rating from 1 to 5.' });
    }
    if (r.kind === 'PROBLEM' && r.rating != null) {
      ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Ratings are only for project checks.' });
    }
    if (new Set(r.photos).size !== r.photos.length) {
      ctx.addIssue({ code: 'custom', path: ['photos'], message: 'The same photo was added twice.' });
    }
    r.photos.forEach((p, i) => {
      const parsed = parseOriginalPathname(p);
      if (!parsed || parsed.projectId !== r.projectId) {
        ctx.addIssue({ code: 'custom', path: ['photos', i], message: 'Photo upload is not for this project.' });
      }
    });
  });

export type SubmitReportInput = z.infer<typeof submitReportSchema>;

/** First validation message, phrased for people. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Please check the form.';
  if (issue.code === 'custom') return issue.message;
  const field = issue.path[0];
  switch (field) {
    case 'comment':
      return `Keep your description under ${COMMENT_MAX} characters.`;
    case 'photos':
      return `Add ${MIN_PHOTOS} to ${MAX_PHOTOS} photos.`;
    case 'userLat':
    case 'userLng':
      return 'We need your location to confirm you are near the project.';
    default:
      return 'Please check the form.';
  }
}
