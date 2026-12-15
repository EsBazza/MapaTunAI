import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Public_Sans, Source_Serif_4 } from 'next/font/google';
import '../globals.css';
import { QueryProvider } from '@/lib/query-client';
import { Header } from '@/components/header';
import { MainLayoutWrapper } from '@/components/main-layout-wrapper';
import { LangProvider } from '@/i18n/client';
import { LANGS, hasLang, htmlLang } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

const publicSans = Public_Sans({
  subsets: ['latin'],
  variable: '--font-public-sans',
  display: 'swap',
});

// Headings: a calm, bookish serif (optical sizes, so big titles stay crisp).
const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  display: 'swap',
  axes: ['opsz'],
});

export const dynamicParams = false;
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  const t = DICTIONARIES[hasLang(lang) ? lang : 'en'].common;
  return { title: t.siteTitle, description: t.siteDescription };
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  viewportFit: 'cover',
};

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLang(lang)) notFound();
  const t = DICTIONARIES[lang].common;
  return (
    <html lang={htmlLang(lang)} className={`${publicSans.variable} ${sourceSerif.variable}`}>
      <body className="min-h-dvh bg-canvas text-ink antialiased overflow-x-hidden">
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-[200%] rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white transition-transform focus:translate-y-0"
        >
          {t.skipToContent}
        </a>
        <LangProvider lang={lang}>
          <QueryProvider>
            <Header />
            <MainLayoutWrapper>{children}</MainLayoutWrapper>
          </QueryProvider>
        </LangProvider>
      </body>
    </html>
  );
}
