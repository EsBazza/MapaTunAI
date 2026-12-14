import type { Metadata, Viewport } from 'next';
import { Public_Sans } from 'next/font/google';
import './globals.css';
import { QueryProvider } from '@/lib/query-client';
import { Header } from '@/components/header';
import { MainLayoutWrapper } from '@/components/main-layout-wrapper';

const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-public-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "MapaTunAI: Mapping what's real",
  description:
    "Every DPWH public works contract in the Philippines, checked against satellite photos and reports from people who live near the site.",
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={publicSans.variable}>
      <body className="min-h-dvh bg-canvas text-ink antialiased overflow-x-hidden">
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-[200%] rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white transition-transform focus:translate-y-0"
        >
          Skip to content
        </a>
        <QueryProvider>
          <Header />
          <MainLayoutWrapper>
            {children}
          </MainLayoutWrapper>
        </QueryProvider>
      </body>
    </html>
  );
}
