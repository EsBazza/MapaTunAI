'use client';

import Image from 'next/image';
import Link from '@/i18n/link';
import { useDict } from '@/i18n/client';
import { LanguageSwitch } from './language-switch';
import { CONTACT_EMAIL } from '@/lib/constants';
import { ThemeToggle } from './theme-toggle';

const linkClass = 'inline-flex min-h-11 items-center text-sm text-ink-muted transition-colors duration-150 hover:text-ink pointer-fine:min-h-9';

export function SiteFooter({ className = '' }: { className?: string }) {
  const t = useDict().common.footer;
  const columns = [
    {
      title: t.explore,
      links: [
        { href: '/map', label: t.links.map },
        { href: '/search', label: t.links.search },
        { href: '/areas', label: t.links.areas },
        { href: '/contractors', label: t.links.contractors },
      ],
    },
    {
      title: t.aboutTitle,
      links: [
        { href: '/data', label: t.links.data },
        { href: '/data#gaps', label: t.links.gaps },
        { href: '/#how-title', label: t.links.how },
      ],
    },
  ];

  return (
    <footer className={`w-full border-t border-line bg-surface ${className}`}>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-8 pt-10 sm:px-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-14 md:pt-12">
        <div className="min-w-0">
          <Link href="/" className="inline-block rounded-lg" aria-label={t.home}>
            <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-11 w-auto dark:hidden sm:h-12" />
            <Image src="/MAPATUNAI-light.png" alt="MapaTunAI" width={1080} height={424} className="hidden h-11 w-auto dark:block sm:h-12" />
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-muted">{t.mission}</p>
          <p className="mt-3 text-sm text-ink-subtle">
            {t.about} <strong className="font-semibold text-ink">UA HOW 2</strong>.
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-muted">
            {t.corrections}{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-semibold text-accent underline-offset-2 hover:underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>

        <nav aria-label={t.label} className="grid grid-cols-2 gap-8">
          {columns.map((col) => (
            <div key={col.title} className="min-w-0">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">{col.title}</h2>
              <ul className="mt-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      <span className="link-draw">{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto max-w-6xl space-y-4 px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8">
          {/* The header carries both from the sm breakpoint up; phones get them here. */}
          <div className="flex flex-wrap gap-2 sm:hidden">
            <LanguageSwitch variant="footer" />
            <ThemeToggle variant="footer" />
          </div>
          <p className="text-xs leading-relaxed text-ink-subtle">
            {t.notAffiliated} {t.fineprint(new Date().getFullYear())}
          </p>
        </div>
      </div>
    </footer>
  );
}
