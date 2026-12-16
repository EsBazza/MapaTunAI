import { HeroSearch } from '@/components/landing/hero-search';
import { LiveTotals } from '@/components/landing/live-totals';
import { HeroDots } from '@/components/landing/hero-dots';
import { WhySection } from '@/components/landing/why-section';
import { NewsSection } from '@/components/landing/news-section';
import { WhereSection } from '@/components/landing/where-section';
import { BridgeBand } from '@/components/landing/bridge-band';
import { HowItWorks } from '@/components/landing/how-it-works';
import { AboutData } from '@/components/landing/about-data';
import { SiteFooter } from '@/components/site-footer';
import { LanguageSwitch } from '@/components/language-switch';
import { HomeGuide } from '@/components/landing/home-guide';
import type { Metadata } from 'next';
import { getDict, getLang } from '@/i18n/server';
import { alternatesFor } from '@/i18n/config';

// The data notes come from the database; the sync refreshes them through /api/revalidate.
export const revalidate = 21600;

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternatesFor(await getLang(), '/') };
}

export default async function HomePage() {
  const t = (await getDict()).landing;
  return (
    <div className="w-full bg-canvas text-ink">
      <section aria-labelledby="hero-title" className="on-navy relative overflow-hidden bg-navy text-on-navy">
        {/* Soft light behind the country, so the navy has depth instead of one flat colour. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_78%_45%,rgb(124_176_255/0.16),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pb-12 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-10 lg:pb-16 lg:pt-16">
          {/* Phones and tablets: the country sits behind the text, faint. Large screens: its own column. */}
          <HeroDots className="pointer-events-none absolute -right-24 top-4 w-[19rem] opacity-35 sm:-right-10 sm:w-[24rem] lg:relative lg:order-2 lg:mx-auto lg:w-full lg:max-w-[26rem] lg:opacity-100" />
          <div className="relative min-w-0">
            <h1 id="hero-title" className="text-4xl font-bold leading-[1.05] tracking-[-0.025em] text-white sm:text-5xl lg:text-6xl">
              {t.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-on-navy-muted">{t.heroBody}</p>
            {/* The header has no room for the language switch on phones. */}
            <LanguageSwitch variant="footer" onNavy className="mt-4 sm:hidden" />
            <div className="mt-7 max-w-xl">
              <HeroSearch />
            </div>
            <div className="mt-10">
              <LiveTotals />
            </div>
            <HomeGuide className="mt-6" />
          </div>
        </div>
      </section>

      <WhySection />
      <NewsSection />
      <HowItWorks />
      <WhereSection />
      <AboutData />
      <BridgeBand />
      <SiteFooter />
    </div>
  );
}
