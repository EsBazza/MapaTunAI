'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Building2, Map, Search } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/map', label: 'Map', icon: Map },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/contractors', label: 'Contractors', icon: Building2 },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface pt-safe">
      <div className="mx-auto flex h-[var(--header-h)] w-full max-w-[96rem] items-center justify-between gap-3 px-safe md:px-8">
        <Link href="/" className="-ml-1 flex shrink-0 items-center rounded-md p-1" aria-label="MapaTunAI home">
          <Image src="/MAPATUNAI.png" alt="MapaTunAI" width={1080} height={424} className="h-8 w-auto md:h-9" priority />
        </Link>

        <nav aria-label="Primary">
          <ul className="flex items-center gap-0.5 md:gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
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
      </div>
    </header>
  );
}
