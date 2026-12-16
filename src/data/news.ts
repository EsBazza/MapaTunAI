/**
 * News coverage shown beside the record: a reviewed list, changed only by pull
 * request, so every article and every link to a project, contractor or place
 * has been read by a person before it is published. Nothing here is fetched or
 * matched automatically.
 *
 * Rules (src/lib/news.test.ts checks the shape):
 * - Link an article to a project only when the article names that project's
 *   DPWH contract ID. Otherwise link it to the contractors or provinces it names.
 * - title is the outlet's own headline; note is our own neutral one-line summary
 *   of what the article reports (who said or found what). No copied text.
 * - Pages say the claims are the outlet's and that MapaTunAI hasn't verified them.
 */

export interface NewsItem {
  /** Stable, unique: outlet-date-slug. */
  id: string;
  url: string;
  /** The outlet's headline, as published. */
  title: string;
  outlet: string;
  /** YYYY-MM-DD */
  publishedAt: string;
  lang: 'en' | 'fil';
  note: { en: string; fil: string };
  about: {
    /** DPWH contract IDs the article names. */
    projects?: string[];
    /** ContractorEntity ids (e.g. pcab-46535) of companies the article names in connection with the projects. */
    contractors?: string[];
    /** Province names, as in the Province table. */
    provinces?: string[];
    /** On a project page, province news shows only for these DPWH categories. */
    categories?: string[];
    /** Shown on the home page. */
    home?: boolean;
  };
}

const FLOOD = ['Flood Control and Drainage'];

export const NEWS: NewsItem[] = [
  {
    id: 'philstar-2025-11-04-ici-topnotch-bulacan',
    url: 'https://www.philstar.com/headlines/2025/11/04/2484794/ici-flags-dpwh-topnotch-over-unbuilt-p72-m-bulacan-flood-control-project',
    title: 'ICI flags DPWH, Topnotch over unbuilt P72-M Bulacan flood control project',
    outlet: 'Philstar.com',
    publishedAt: '2025-11-04',
    lang: 'en',
    note: {
      en: 'The Independent Commission for Infrastructure told the Ombudsman that a riverbank-protection project in Plaridel (contract 25CC0148) was paid in full but not built at its approved site. The commission called its findings preliminary.',
      fil: 'Iniulat ng Independent Commission for Infrastructure sa Ombudsman na bayad nang buo ang isang proyektong riverbank protection sa Plaridel (kontrata 25CC0148) pero hindi itinayo sa aprubadong lugar nito. Paunang resulta pa lang daw ito, ayon sa komisyon.',
    },
    about: { projects: ['25CC0148'], contractors: ['pcab-34061'], provinces: ['Bulacan'], categories: FLOOD, home: true },
  },
  {
    id: 'tribune-2025-10-24-coa-p309m-bulacan',
    url: 'https://tribune.net.ph/2025/10/24/coa-flags-p309m-ghost-flood-projects-in-bulacan',
    title: 'COA flags P309M ‘ghost’ flood projects in Bulacan',
    outlet: 'Daily Tribune',
    publishedAt: '2025-10-24',
    lang: 'en',
    note: {
      en: 'The Commission on Audit said its reports flagged four flood-control projects of DPWH’s Bulacan 1st District Engineering Office, worth over ₱309 million, as not built or built in the wrong place.',
      fil: 'Ayon sa Commission on Audit, apat na proyektong flood control ng Bulacan 1st District Engineering Office ng DPWH, na nagkakahalaga ng mahigit ₱309 milyon, ang lumabas sa audit nito na hindi naitayo o naitayo sa maling lugar.',
    },
    about: { contractors: ['pcab-48517', 'pcab-13810', 'pcab-20201', 'pcab-38559'], provinces: ['Bulacan'], categories: FLOOD, home: true },
  },
  {
    id: 'sunstar-2025-09-18-bulacan-engineer-admits',
    url: 'https://www.sunstar.com.ph/manila/bulacan-engineer-admits-role-in-ghost-flood-control-projects',
    title: 'Bulacan engineer admits role in ‘ghost’ flood control projects',
    outlet: 'SunStar',
    publishedAt: '2025-09-18',
    lang: 'en',
    note: {
      en: 'At a Senate hearing, the owner of SYMS Construction Trading said others used her firm’s license for 41 projects, including three alleged ghost projects. A former Bulacan district engineer admitted taking part.',
      fil: 'Sa isang pagdinig sa Senado, sinabi ng may-ari ng SYMS Construction Trading na ginamit ng iba ang lisensiya ng kompanya niya sa 41 proyekto, kasama ang tatlong umano’y ghost project. Inamin ng isang dating district engineer ng Bulacan ang pagkakasangkot niya.',
    },
    about: { contractors: ['pcab-48517', 'pcab-46535'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'mb-2025-08-19-dpwh-confirms-bulacan',
    url: 'https://mb.com.ph/2025/08/19/dpwh-chief-confirms-suspected-ghost-flood-control-projects-in-bulacan',
    title: 'DPWH chief confirms suspected ‘ghost’ flood control projects in Bulacan',
    outlet: 'Manila Bulletin',
    publishedAt: '2025-08-19',
    lang: 'en',
    note: {
      en: 'At a Senate hearing, DPWH Secretary Manuel Bonoan said some flood-control projects in Bulacan may be ghost projects, and that his office was still checking them.',
      fil: 'Sa isang pagdinig sa Senado, sinabi ni DPWH Secretary Manuel Bonoan na posibleng ghost project ang ilang proyektong flood control sa Bulacan, at sinusuri pa ito ng kaniyang tanggapan.',
    },
    about: { contractors: ['pcab-46535', 'pcab-48517'], provinces: ['Bulacan'], categories: FLOOD, home: true },
  },
];
