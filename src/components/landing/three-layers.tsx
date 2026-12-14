import Link from 'next/link';
import { FileText, Satellite, Users, type LucideIcon } from 'lucide-react';
import { MAX_REVIEW_RADIUS_KM } from '@/lib/geo';

const LAYERS: { icon: LucideIcon; source: string; title: string; body: string; limit: string }[] = [
  {
    icon: FileText,
    source: 'Government records',
    title: 'What DPWH reports',
    body: 'Contract amounts, contractors, locations, start and target dates, and how much work DPWH says is done, from its public Transparency Portal.',
    limit: 'DPWH does not publish payments yet, and many target dates are missing. We show the gap instead of guessing.',
  },
  {
    icon: Users,
    source: 'People near the site',
    title: 'What people on the ground see',
    body: `Reports from people within ${MAX_REVIEW_RADIUS_KM} km of the project, each with a photo from the site. A text code to the reporter’s phone confirms each one comes from a real person.`,
    limit: 'One report is one person’s view. Several reports that agree carry more weight.',
  },
  {
    icon: Satellite,
    source: 'Satellite photos',
    title: 'What satellite photos show',
    body: 'Photos of the same spot from before the project started and from today, so you can see whether a road or dike was actually built.',
    limit: 'Photos can be old or cloudy, and need an exact location. They are a clue, not proof.',
  },
];

/** The three layers of evidence every project page puts side by side. */
export function ThreeLayers() {
  return (
    <section aria-labelledby="layers-title" className="border-b border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 id="layers-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Three layers of evidence
          </h2>
          <p className="mt-3 max-w-[65ch] text-base leading-relaxed text-ink-muted">
            No single source tells the whole story. Each project page puts all three next to each other, so you can
            judge for yourself.
          </p>
        </div>

        <ol className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-3">
          {LAYERS.map(({ icon: Icon, source, title, body, limit }, i) => (
            <li key={source} className="border-t-2 border-ink pt-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                <span>
                  <span className="tabular">Layer {i + 1}</span> · {source}
                </span>
              </p>
              <h3 className="mt-3 text-lg font-bold text-ink">{title}</h3>
              <p className="mt-2 leading-relaxed text-ink-muted">{body}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink">Limits: </span>
                {limit}
              </p>
            </li>
          ))}
        </ol>

        <p className="mt-10 text-sm text-ink-muted">
          <Link href="/data" className="font-semibold text-accent underline underline-offset-2">
            About the data
          </Link>{' '}
          explains where each figure comes from and what the records leave out.
        </p>
      </div>
    </section>
  );
}
