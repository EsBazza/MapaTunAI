'use client';

import Image from 'next/image';
import { Building2, Map, Search } from 'lucide-react';
import Link from '@/i18n/link';
import { useDict, usePathname } from '@/i18n/client';
import { LanguageSwitch } from './language-switch';
import { ThemeToggle } from './theme-toggle';

export function Header() {
  const pathname = usePathname();
  const t = useDict().common;
  const items = [
    { href: '/map', label: t.nav.map, icon: Map },
    { href: '/search', label: t.nav.search, icon: Search },
    { href: '/contractors', label: t.nav.contractors, icon: Building2 },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface pt-safe">
      <div className="mx-auto flex h-[var(--header-h)] w-full max-w-[96rem] items-center justify-between gap-3 px-safe md:px-8">
        <Link href="/" className="-ml-1 flex shrink-0 items-center rounded-md p-1" aria-label={t.home}>
          {/* Dark mode: the logo with white "map", made for navy bands. */}
          <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-8 w-auto md:h-9 dark:hidden" priority />
          <Image src="/MAPATUNAI-light.png" alt="MapaTunAI" width={1080} height={424} className="hidden h-8 w-auto md:h-9 dark:block" />
        </Link>

        <div className="flex items-center gap-1">
          <nav aria-label={t.nav.primary}>
            <ul className="flex items-center gap-0.5 md:gap-1">
              {items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      data-guide={`nav${href.replace('/', '-')}`}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-semibold leading-none transition-colors duration-150 md:min-w-0 md:flex-row md:gap-2 md:px-3.5 md:text-sm ${
                        active ? 'bg-accent-50 text-accent' : 'text-ink-muted hover:bg-sunken hover:text-ink'
                      }`}
                    >
                      <Icon className="size-5 md:size-4" strokeWidth={1.9} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {/* Phones have no room here: both switches are in the footer (language also on the home page). */}
          <LanguageSwitch className="hidden sm:flex" />
          <ThemeToggle className="hidden sm:flex" />
        </div>
      </div>
    </header>
  );
}
