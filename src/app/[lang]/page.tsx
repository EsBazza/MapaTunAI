import { Map as MapIcon } from 'lucide-react';
import { LiveTotals } from '@/components/landing/live-totals';
import { HeroBackdrop, HeroCredit } from '@/components/landing/hero-backdrop';
import { WhySection } from '@/components/landing/why-section';
import { NewsSection } from '@/components/landing/news-section';
import { WhereSection } from '@/components/landing/where-section';
import { BridgeBand } from '@/components/landing/bridge-band';
import { HowItWorks } from '@/components/landing/how-it-works';
import { AboutData } from '@/components/landing/about-data';
import { SiteFooter } from '@/components/site-footer';
import { LanguageSwitch } from '@/components/language-switch';
import { HomeGuide } from '@/components/landing/home-guide';
import { ButtonLink } from '@/components/ui';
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
      {/* The problem, shown: aerial footage of floods (components/landing/hero-backdrop.tsx), under a navy wash. */}
      <section aria-labelledby="hero-title" className="on-navy relative isolate overflow-hidden bg-navy-950 text-on-navy">
        <HeroBackdrop />
        <div className="mx-auto flex min-h-[34rem] max-w-6xl flex-col justify-end px-5 pb-6 pt-16 sm:px-8 sm:pt-20 lg:min-h-[40rem] lg:pt-24">
          <div className="max-w-2xl">
            <h1 id="hero-title" className="text-4xl font-bold leading-[1.05] tracking-[-0.025em] text-white sm:text-5xl lg:text-6xl">
              {t.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-on-navy-muted">{t.heroBody}</p>
            {/* The header has no room for the language switch on phones. */}
            <LanguageSwitch variant="footer" onNavy className="mt-4 sm:hidden" />
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <ButtonLink href="/map" variant="amber" size="lg">
                <MapIcon className="size-5" aria-hidden="true" />
                {t.hero.map}
              </ButtonLink>
              <HomeGuide className="min-h-12 px-5" />
            </div>
          </div>
          <div className="mt-12">
            <LiveTotals />
          </div>
          <HeroCredit className="mt-8 border-t border-on-navy-line pt-3" />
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
