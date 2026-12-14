'use client';

import { usePathname } from 'next/navigation';

/**
 * The map fills the screen under the header; every other page owns its own
 * width and padding so headers and bands can run edge to edge.
 */
export function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === '/map') {
    return (
      <main id="main-content" className="h-[calc(100dvh-var(--header-total))] w-full overflow-hidden">
        {children}
      </main>
    );
  }

  return (
    <main id="main-content" className="w-full overflow-x-clip">
      {children}
    </main>
  );
}
