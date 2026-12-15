import { HeroSearch } from '@/components/landing/hero-search';
import { LiveTotals } from '@/components/landing/live-totals';
import { CountryMap } from '@/components/landing/ph-3d';
import { FeaturedProjectSection } from '@/components/landing/featured-project';
import { RegionsTable } from '@/components/landing/regions-table';
import { BridgeBand } from '@/components/landing/bridge-band';
import { ThreeLayers } from '@/components/landing/three-layers';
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
      <section aria-labelledby="hero-title" className="on-navy bg-navy text-on-navy">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-12 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-14 lg:pb-16 lg:pt-16">
          <div className="min-w-0">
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

          <div data-guide="home-country" className="mx-auto w-full max-w-md lg:max-w-none">
            <CountryMap onNavy />
          </div>
        </div>
      </section>

      <ThreeLayers />
      <FeaturedProjectSection />
      <RegionsTable />
      <AboutData />
      <BridgeBand />
      <SiteFooter />
    </div>
  );
}
