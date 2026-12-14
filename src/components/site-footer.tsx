import Link from 'next/link';
import Image from 'next/image';

const LINKS = [
  { href: '/map', label: 'National map' },
  { href: '/search', label: 'Search projects' },
  { href: '/areas', label: 'Area report cards' },
  { href: '/contractors', label: 'Contractors' },
  { href: '/data', label: 'About the data' },
];

export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`w-full border-t border-line bg-surface ${className}`}>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-9 w-auto" />
          <p className="max-w-md text-sm leading-relaxed text-ink-muted">
            An independent, public-interest project built by <strong className="font-semibold text-ink">UA HOW 2</strong>.
            Not affiliated with DPWH or any government agency.
          </p>
        </div>

        <nav aria-label="Footer" className="md:justify-self-end">
          <h2 className="text-sm font-semibold text-ink">Explore</h2>
          <ul className="mt-2">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-sm text-accent hover:underline md:min-h-10"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs leading-relaxed text-ink-subtle sm:px-8">
          &copy; {new Date().getFullYear()} MapaTunAI by UA HOW 2. Contract figures come from public DPWH records.
          Satellite imagery: Esri World Imagery Wayback. Citizen reports are from SMS-verified reporters and are their own
          accounts.
        </p>
      </div>
    </footer>
  );
}
