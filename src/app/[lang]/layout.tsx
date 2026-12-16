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
import { ThemeScript } from '@/components/theme-script';
import { RevealOnScroll } from '@/components/reveal-on-scroll';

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
  // The browser bar follows the device setting (a theme picked on the site can't reach this tag before paint).
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#121b2c' },
  ],
  viewportFit: 'cover',
};

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLang(lang)) notFound();
  const t = DICTIONARIES[lang].common;
  return (
    // data-theme is set before paint by <ThemeScript />, so React must accept the DOM's value.
    <html lang={htmlLang(lang)} data-theme="light" className={`${publicSans.variable} ${sourceSerif.variable}`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh bg-canvas text-ink antialiased overflow-x-hidden">
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-y-[200%] rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-on-fill transition-transform focus:translate-y-0"
        >
          {t.skipToContent}
        </a>
        <LangProvider lang={lang}>
          <QueryProvider>
            <Header />
            <MainLayoutWrapper>{children}</MainLayoutWrapper>
            <RevealOnScroll />
          </QueryProvider>
        </LangProvider>
      </body>
    </html>
  );
}
