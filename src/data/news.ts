/**
 * News coverage shown beside the record: a reviewed list, changed only by pull
 * request, so every article and every link to a project, contractor or place
 * has been read by a person before it is published. Nothing here is fetched or
 * matched automatically.
 *
 * Rules (src/lib/news.test.ts checks the shape):
 * - Link an article to a project only when it identifies that one record: it
 *   names the DPWH contract ID, or quotes an amount that matches exactly one
 *   record to the centavo, or gives a barangay, town, contractor and amount that
 *   fit exactly one record (check with scripts/news/check.ts and a query on
 *   production). Otherwise link it to the contractors or provinces it names.
 * - Where an outlet reports a counter-claim (e.g. a project said to be a ghost
 *   is reported nearly complete), list that article too.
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
    id: 'mb-2026-08-28-ombudsman-co-balagtas',
    url: 'https://mb.com.ph/2026/08/28/ombudsman-files-graft-malversation-raps-vs-co-dpwh-execs-over-77-m-bulacan-flood-control-project',
    title: 'Ombudsman files graft, malversation raps vs Co, DPWH execs over ₱77-M Bulacan flood control project',
    outlet: 'Manila Bulletin',
    publishedAt: '2026-08-28',
    lang: 'en',
    note: {
      en: 'The Ombudsman filed graft and malversation charges at the Sandiganbayan over a riverbank-protection project on the Balagtas River in Barangay San Juan, Balagtas (contract 25CC0155). It says the project was declared complete, but an inspection found it did not exist.',
      fil: 'Nagsampa ang Ombudsman ng kasong graft at malversation sa Sandiganbayan kaugnay ng isang proyektong riverbank protection sa Balagtas River sa Barangay San Juan, Balagtas (kontrata 25CC0155). Idineklara raw itong tapos, pero lumabas sa inspeksiyon na wala ito.',
    },
    about: { projects: ['25CC0155'], contractors: ['pcab-48517'], provinces: ['Bulacan'], categories: FLOOD, home: true },
  },
  {
    id: 'mb-2026-01-16-ombudsman-revilla-pandi',
    url: 'https://mb.com.ph/2026/01/16/non-bailable-malversation-of-public-funds-graft-cases-filed-before-sandiganbayan-against-ex-sen-bong-revilla-other-accused',
    title: 'Non-bailable malversation of public funds, graft cases filed before Sandiganbayan against ex-Sen Bong Revilla, other accused',
    outlet: 'Manila Bulletin',
    publishedAt: '2026-01-16',
    lang: 'en',
    note: {
      en: 'The Ombudsman filed graft and malversation cases at the Sandiganbayan against former senator Bong Revilla and DPWH Bulacan officials over a flood-control project in Pandi that it says was never carried out. Revilla has denied the allegations.',
      fil: 'Nagsampa ang Ombudsman ng kasong graft at malversation sa Sandiganbayan laban kay dating senador Bong Revilla at mga opisyal ng DPWH Bulacan, kaugnay ng isang proyektong flood control sa Pandi na hindi raw kailanman ginawa. Itinanggi ni Revilla ang mga paratang.',
    },
    about: { provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'tribune-2025-12-19-davao-occidental-not-ghost',
    url: 'https://tribune.net.ph/2025/12/19/p965-million-davao-occidental-flood-control-project-nearly-completed-not-ghost',
    title: 'P96.5 million Davao Occidental flood control project nearly completed, not ‘ghost’',
    outlet: 'Daily Tribune',
    publishedAt: '2025-12-19',
    lang: 'en',
    note: {
      en: 'Citing DPWH documents, the paper reports that the concrete revetment in Culaman, Jose Abad Santos (project 22LE0029) is nearly complete, and quotes a DPWH source who disputes that it is a ghost project.',
      fil: 'Batay sa mga dokumento ng DPWH, iniulat ng pahayagan na halos tapos na ang concrete revetment sa Culaman, Jose Abad Santos (proyekto 22LE0029), at sinipi ang isang source sa DPWH na tumututol na ghost project ito.',
    },
    about: { projects: ['22LE0029'], contractors: ['pcab-39196'], provinces: ['Davao Occidental'], categories: FLOOD },
  },
  {
    id: 'sunstar-2025-12-05-ombudsman-discaya-davao-occidental',
    url: 'https://www.sunstar.com.ph/manila/ombudsman-files-raps-vs-discaya-others-over-p965-m-ghost-project',
    title: 'Ombudsman files raps vs Discaya, others over P96.5-M ‘ghost’ project',
    outlet: 'SunStar',
    publishedAt: '2025-12-05',
    lang: 'en',
    note: {
      en: 'The Ombudsman filed graft and malversation charges in a Digos City court over a ₱96.5-million flood-control project in Davao Occidental, awarded in 2022, that an inspection in September 2025 found did not exist.',
      fil: 'Nagsampa ang Ombudsman ng kasong graft at malversation sa isang korte sa Digos City kaugnay ng ₱96.5-milyong proyektong flood control sa Davao Occidental, na iginawad noong 2022, at lumabas sa inspeksiyon noong Setyembre 2025 na wala.',
    },
    about: { projects: ['22LE0029'], contractors: ['pcab-39196'], provinces: ['Davao Occidental'], categories: FLOOD },
  },
  {
    id: 'gma-2025-11-12-coa-p344m-bulacan',
    url: 'https://www.gmanetwork.com/news/topstories/nation/965797/coa-finds-p344-m-bulacan-flood-control-projects-as-ghost-mismatched/story/',
    title: 'COA finds P344-M Bulacan flood control projects as ghost, mismatched',
    outlet: 'GMA News',
    publishedAt: '2025-11-12',
    lang: 'en',
    note: {
      en: 'Commission on Audit fraud audits found four riverbank-protection projects of DPWH’s Bulacan 1st District Engineering Office, worth ₱344 million, not built, or built somewhere other than the approved site.',
      fil: 'Lumabas sa mga fraud audit ng Commission on Audit na apat na proyektong riverbank protection ng Bulacan 1st District Engineering Office ng DPWH, na nagkakahalaga ng ₱344 milyon, ang hindi naitayo o naitayo sa ibang lugar kaysa sa inaprubahan.',
    },
    about: { projects: ['24CC0001', '24CC0010'], contractors: ['pcab-48517', 'pcab-20201', 'pcab-49128', 'pcab-46535'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'philstar-2025-11-06-ici-bocaue',
    url: 'https://www.philstar.com/headlines/2025/11/06/2485274/ici-flags-ex-dpwh-chief-others-over-non-existent-bulacan-p95-m-flood-project',
    title: 'ICI flags ex-DPWH chief, others over non-existent Bulacan P95-M flood project',
    outlet: 'Philstar.com',
    publishedAt: '2025-11-06',
    lang: 'en',
    note: {
      en: 'In its fourth interim report to the Ombudsman, the Independent Commission for Infrastructure said a slope-protection project in Barangay Bambang, Bocaue, was paid ₱98,998,749.59 and certified complete, but no work was found at the approved site. The commission called its findings preliminary.',
      fil: 'Sa ikaapat na interim report nito sa Ombudsman, sinabi ng Independent Commission for Infrastructure na binayaran ng ₱98,998,749.59 at sinertipikahang tapos ang isang proyektong slope protection sa Barangay Bambang, Bocaue, pero walang nakitang trabaho sa aprubadong lugar. Paunang resulta pa lang daw ito, ayon sa komisyon.',
    },
    about: { projects: ['24CC0149'], contractors: ['pcab-34061', 'pcab-55228'], provinces: ['Bulacan'], categories: FLOOD, home: true },
  },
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
    about: { contractors: ['pcab-48517', 'pcab-13810', 'pcab-20201', 'pcab-38559'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'mb-2025-10-02-coa-p351m-bulacan',
    url: 'https://mb.com.ph/2025/10/02/coa-turns-over-to-ici-4-fraud-audit-reports-on-p351-m-ghost-flood-control-projects-in-bulacan',
    title: 'COA turns over to ICI 4 fraud audit reports on P351-M ‘ghost’ flood control projects in Bulacan',
    outlet: 'Manila Bulletin',
    publishedAt: '2025-10-02',
    lang: 'en',
    note: {
      en: 'The Commission on Audit gave the Independent Commission for Infrastructure four fraud audit reports on fully paid Bulacan flood-control projects, worth about ₱351 million, where auditors found no structure at the approved sites.',
      fil: 'Ibinigay ng Commission on Audit sa Independent Commission for Infrastructure ang apat na fraud audit report tungkol sa mga bayad nang proyektong flood control sa Bulacan, na nagkakahalaga ng mga ₱351 milyon, kung saan walang nakitang istruktura ang mga auditor sa aprubadong lugar.',
    },
    about: {
      projects: ['25CC0251', '25CC0196', '25CC0148', '23CC0157'],
      contractors: ['pcab-48517', 'pcab-34061', 'pcab-10684'],
      provinces: ['Bulacan'],
      categories: FLOOD,
    },
  },
  {
    id: 'philstar-2025-09-29-ici-naujan',
    url: 'https://www.philstar.com/headlines/2025/09/29/2476269/icis-first-report-charges-sought-vs-zaldy-co-execs-over-p289-m-mindoro-project',
    title: 'ICI’s first report: Charges sought vs Zaldy Co, execs over P289-M Mindoro project',
    outlet: 'Philstar.com',
    publishedAt: '2025-09-29',
    lang: 'en',
    note: {
      en: 'In its first report, the Independent Commission for Infrastructure recommended charges over a road dike along the Mag-Asawang Tubig River in Naujan. It said the government paid ₱84.5 million for materials that should have cost ₱20.6 million.',
      fil: 'Sa unang ulat nito, nagrekomenda ang Independent Commission for Infrastructure ng mga kaso kaugnay ng isang road dike sa Mag-Asawang Tubig River sa Naujan. Ayon dito, ₱84.5 milyon ang ibinayad ng gobyerno para sa mga materyales na dapat ay ₱20.6 milyon lang.',
    },
    about: { projects: ['24E00047'], contractors: ['pcab-15906'], provinces: ['Oriental Mindoro'], categories: FLOOD },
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
    about: { contractors: ['pcab-46535', 'pcab-48517'], provinces: ['Bulacan'], categories: FLOOD },
  },
];
