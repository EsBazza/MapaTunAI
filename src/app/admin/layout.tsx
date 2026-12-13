import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Moderation · MAPATUNAI',
  robots: { index: false, follow: false },
};

// No auth check here: layouts don't re-run on navigation. Each page and every
// /api/admin handler checks the session itself.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[calc(100vh-4rem)] bg-canvas">{children}</div>;
}
