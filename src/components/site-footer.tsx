'use client';

import Image from 'next/image';
import Link from '@/i18n/link';
import { useDict } from '@/i18n/client';
import { LanguageSwitch } from './language-switch';
import { ThemeToggle } from './theme-toggle';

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
      <div className="mx-auto max-w-6xl space-y-5 px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
        <nav aria-label={t.label}>
          <h2 className="sr-only">{t.explore}</h2>
          <ul className="flex flex-wrap gap-x-5">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-11 items-center text-sm font-medium text-ink hover:text-accent md:min-h-10">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-5">
          <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-7 w-auto dark:hidden" />
          <Image src="/MAPATUNAI-light.png" alt="MapaTunAI" width={1080} height={424} className="hidden h-7 w-auto dark:block" />
          <p className="min-w-0 max-w-xl flex-1 basis-64 text-xs leading-relaxed text-ink-subtle">
            {t.about} <strong className="font-semibold text-ink-muted">UA HOW 2</strong>. {t.notAffiliated} {t.fineprint(new Date().getFullYear())}
          </p>
          <div className="flex flex-wrap gap-2">
            <LanguageSwitch variant="footer" />
            <ThemeToggle variant="footer" />
          </div>
        </div>
      </div>
    </footer>
  );
}
