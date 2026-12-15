'use client';

import Image from 'next/image';
import Link from '@/i18n/link';
import { useDict } from '@/i18n/client';
import { LanguageSwitch } from './language-switch';

export function SiteFooter({ className = '' }: { className?: string }) {
  const t = useDict().common.footer;
  const links = [
    { href: '/map', label: t.links.map },
    { href: '/search', label: t.links.search },
    { href: '/areas', label: t.links.areas },
    { href: '/contractors', label: t.links.contractors },
    { href: '/data', label: t.links.data },
  ];
  return (
    <footer className={`w-full border-t border-line bg-surface ${className}`}>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-9 w-auto" />
          <p className="max-w-md text-sm leading-relaxed text-ink-muted">
            {t.about} <strong className="font-semibold text-ink">UA HOW 2</strong>. {t.notAffiliated}
          </p>
          <LanguageSwitch variant="footer" />
        </div>

        <nav aria-label={t.label} className="md:justify-self-end">
          <h2 className="text-sm font-semibold text-ink">{t.explore}</h2>
          <ul className="mt-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-11 items-center text-sm text-accent hover:underline md:min-h-10">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs leading-relaxed text-ink-subtle sm:px-8">
          {t.fineprint(new Date().getFullYear())}
        </p>
      </div>
    </footer>
  );
}
