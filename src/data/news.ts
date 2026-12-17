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
 * - image is the article's own og:image address, copied from its page as is.
 */

export interface NewsItem {
  /** Stable, unique: outlet-date-slug. */
  id: string;
  url: string;
  /**
   * The outlet's own share picture (the og:image its page names), shown on the card
   * like a link preview, credited to the outlet. Without one the card shows a
   * satellite view of the place instead.
   */
  image?: string;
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
  };
}

const FLOOD = ['Flood Control and Drainage'];

export const NEWS: NewsItem[] = [
  {
    id: 'gma-2026-12-11-gardiola-baliwag',
    url: 'https://www.gmanetwork.com/news/topstories/nation/1012355/arrest-warrant-out-vs-cws-rep-gardiola-others-over-flood-control-projects-in-bulacan/story/',
    image: 'https://images.gmanews.tv/webpics/2026/07/gardiola_2026_07_31_17_24_00.JPG',
    title: 'Arrest warrant out vs. CWS Rep. Gardiola, others over flood control projects in Bulacan',
    outlet: 'GMA News',
    publishedAt: '2026-12-11',
    lang: 'en',
    note: {
      en: 'The Sandiganbayan ordered the arrest of Rep. Edwin Gardiola and 17 others over three flood-control projects in Baliwag worth about ₱186 million, which the Ombudsman says were paid in full before the work was done. Gardiola had not responded when the story was posted. It also reports two engineers detained in a separate case over contract 22CC0058 in Bulusan, Calumpit.',
      fil: 'Ipinag-utos ng Sandiganbayan ang pag-aresto kay Rep. Edwin Gardiola at 17 iba pa kaugnay ng tatlong proyektong flood control sa Baliwag na nagkakahalaga ng mga ₱186 milyon, na ayon sa Ombudsman ay buong nabayaran bago pa natapos ang trabaho. Hindi pa sumasagot si Gardiola nang ilabas ang balita. Iniulat din na dalawang inhinyero ang nakakulong sa hiwalay na kaso tungkol sa kontrata 22CC0058 sa Bulusan, Calumpit.',
    },
    about: { projects: ['22CC0058'], contractors: ['pcab-17371'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'tribune-2026-10-14-nbi-davao-city',
    url: 'https://tribune.net.ph/2026/10/14/nbi-files-raps-vs-21-over-davao-flood-control-projects',
    image: 'https://images.assettype.com/tribune/2026-10-13/w1v2q4xt/WhatsApp-Image-2026-10-13-at-15.04.52.jpeg?w=1200&auto=format&q=70&rect=0%2C150%2C1600%2C900&h=675&fit=crop',
    title: 'NBI files raps vs 21 over Davao flood control projects',
    outlet: 'Daily Tribune',
    publishedAt: '2026-10-14',
    lang: 'en',
    note: {
      en: 'The NBI filed falsification and graft complaints at the Justice Department against 21 people over flood-control projects in Davao City, including DPWH Davao engineers and people from Genesis88 Construction and Agong Builders. DPWH Secretary Vince Dizon welcomed the filing. The article reports no response from the companies.',
      fil: 'Nagsampa ang NBI ng reklamong falsification at graft sa Department of Justice laban sa 21 tao kaugnay ng mga proyektong flood control sa Davao City, kasama ang mga inhinyero ng DPWH Davao at mga tao mula sa Genesis88 Construction at Agong Builders. Ikinatuwa ni DPWH Secretary Vince Dizon ang pagsasampa. Walang iniulat na sagot ng mga kompanya.',
    },
    about: { contractors: ['pcab-40999', 'pcab-40494'], provinces: ['Davao del Sur'], categories: FLOOD },
  },
  {
    id: 'mb-2026-08-28-ombudsman-co-balagtas',
    url: 'https://mb.com.ph/2026/08/28/ombudsman-files-graft-malversation-raps-vs-co-dpwh-execs-over-77-m-bulacan-flood-control-project',
    image: 'https://mb.com.ph/manilabulletin/uploads/images/2026/08/28/127271.webp',
    title: 'Ombudsman files graft, malversation raps vs Co, DPWH execs over ₱77-M Bulacan flood control project',
    outlet: 'Manila Bulletin',
    publishedAt: '2026-08-28',
    lang: 'en',
    note: {
      en: 'The Ombudsman filed graft and malversation charges at the Sandiganbayan over a riverbank-protection project on the Balagtas River in Barangay San Juan, Balagtas (contract 25CC0155). It says the project was declared complete, but an inspection found it did not exist.',
      fil: 'Nagsampa ang Ombudsman ng kasong graft at malversation sa Sandiganbayan kaugnay ng isang proyektong riverbank protection sa Balagtas River sa Barangay San Juan, Balagtas (kontrata 25CC0155). Idineklara raw itong tapos, pero lumabas sa inspeksiyon na wala ito.',
    },
    about: { projects: ['25CC0155'], contractors: ['pcab-48517'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'philstar-2026-08-07-la-union-pampanga',
    url: 'https://www.philstar.com/headlines/2026/08/07/2547558/p11-billion-la-union-pampanga-flood-projects-flagged',
    image: 'https://media.philstar.com/photos/2026/08/06/pampanga2023-02-1121-29-45_2026-08-06_22-42-19.jpg',
    title: 'P1.1 billion La Union, Pampanga flood projects flagged',
    outlet: 'The Philippine Star',
    publishedAt: '2026-08-07',
    lang: 'en',
    note: {
      en: 'Groups questioned about ₱774 million in La Union flood-control works after flooding in San Fernando, among them a ₱144.75-million structure in Barangay Pagdaraoan and a ₱144.6-million slope protection from Sagayad to Sevilla. In Pampanga, a barangay chairman filed an Ombudsman complaint over two projects in Mexico; contractor A.D. Gonzales Jr. says an earlier complaint was dismissed for lack of merit.',
      fil: 'Kinuwestiyon ng ilang grupo ang mga ₱774 milyong halaga ng flood control sa La Union matapos bahain ang San Fernando, kabilang ang ₱144.75-milyong istruktura sa Barangay Pagdaraoan at ₱144.6-milyong slope protection mula Sagayad hanggang Sevilla. Sa Pampanga, nagsampa ng reklamo sa Ombudsman ang isang kapitan ng barangay tungkol sa dalawang proyekto sa Mexico; sabi ng kontratistang A.D. Gonzales Jr., ibinasura ang naunang reklamo dahil walang basehan.',
    },
    about: { projects: ['24A00488', '24AE0103'], contractors: ['pcab-10012', 'pcab-31762', 'pcab-48466'], provinces: ['La Union', 'Pampanga'], categories: FLOOD },
  },
  {
    id: 'manilatimes-2026-04-16-sandiganbayan-pandi',
    url: 'https://www.manilatimes.net/2026/04/16/news/national/sandiganbayan-inspects-pandi-ghost-project/2321371',
    image: 'https://www.manilatimes.net/manilatimes/uploads/images/2026/04/16/1015169.jpg',
    title: 'Sandiganbayan inspects Pandi ‘ghost’ project',
    outlet: 'The Manila Times',
    publishedAt: '2026-04-16',
    lang: 'en',
    note: {
      en: 'Sandiganbayan justices inspected a 128-metre flood-control project in Pandi (project 299). A DPWH Bulacan officer told the court he saw no accomplishment; defence lawyers said sheet piles may be under the soil, and the prosecution agreed some sheet piles were visible. Former senator Bong Revilla has said he had no hand in the project.',
      fil: 'Ininspeksiyon ng mga mahistrado ng Sandiganbayan ang isang 128-metrong proyektong flood control sa Pandi (project 299). Sinabi ng isang opisyal ng DPWH Bulacan sa korte na wala siyang nakitang natapos na trabaho; sabi ng mga abogado ng depensa, baka nasa ilalim ng lupa ang mga sheet pile, at inamin ng prosekusyon na may ilang sheet pile na nakikita. Sinabi ni dating senador Bong Revilla na wala siyang kinalaman sa proyekto.',
    },
    about: { projects: ['25CC0299'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'tribune-2026-02-16-davao-occidental-complaint',
    url: 'https://tribune.net.ph/2026/02/16/p965-m-ghost-flood-control-project-haunts-dpwh-davao-occidental',
    image: 'https://images.assettype.com/tribune/2026-02-16/ajslz3ok/IMG0764.jpeg?w=1200&auto=format&q=70&rect=0%2C150%2C1600%2C900&h=675&fit=crop',
    title: 'P96.5-M ‘ghost’ flood-control project haunts DPWH Davao Occidental',
    outlet: 'Daily Tribune',
    publishedAt: '2026-02-16',
    lang: 'en',
    note: {
      en: 'Daily Tribune reports on DPWH Secretary Vivencio Dizon’s Ombudsman complaint over the Culaman revetment in Jose Abad Santos (project 22LE0029), certified complete in 2022 and paid in full. Two local officials say work began only in August 2025; the former district engineer says it was finished earlier and later damaged by floods.',
      fil: 'Iniulat ng Daily Tribune ang reklamo ni DPWH Secretary Vivencio Dizon sa Ombudsman tungkol sa revetment sa Culaman, Jose Abad Santos (proyekto 22LE0029), na sinertipikahang tapos noong 2022 at buong nabayaran. Sabi ng dalawang lokal na opisyal, noong Agosto 2025 lang nagsimula ang trabaho; sabi naman ng dating district engineer, natapos ito noon pa at nasira kalaunan ng baha.',
    },
    about: { projects: ['22LE0029'], contractors: ['pcab-39196'], provinces: ['Davao Occidental'], categories: FLOOD },
  },
  {
    id: 'manilatimes-2026-02-13-coa-p275m-bulacan',
    url: 'https://www.manilatimes.net/2026/02/13/news/coa-files-reports-of-p275m-in-dpwh-ghost-projects-deficiencies-to-ombudsman/2278161',
    image: 'https://www.manilatimes.net/manilatimes/uploads/images/2026/02/13/937603.jpg',
    title: 'COA files reports of P275M in DPWH ghost projects, deficiencies to Ombudsman',
    outlet: 'The Manila Times',
    publishedAt: '2026-02-13',
    lang: 'en',
    note: {
      en: 'COA filed four fraud audit reports with the Ombudsman on DPWH Bulacan 1st District projects awarded to SYMS Construction Trading and Wawao Builders, citing missing structures, unauthorised relocations and payments for structures built before the contracts. Projects named include Sta. Monica in Hagonoy (24CC0195), Malibong Bata in Pandi (24CC0356) and Phase IV in San Roque, Baliuag (24CC0025). The article has no response from DPWH or the contractors.',
      fil: 'Nagsampa ang COA ng apat na fraud audit report sa Ombudsman tungkol sa mga proyekto ng DPWH Bulacan 1st District na iginawad sa SYMS Construction Trading at Wawao Builders: walang makitang istruktura, inilipat ang lugar nang walang pahintulot, at binayaran ang mga istrukturang nauna pa sa kontrata. Kabilang sa mga binanggit ang Sta. Monica sa Hagonoy (24CC0195), Malibong Bata sa Pandi (24CC0356) at Phase IV sa San Roque, Baliuag (24CC0025). Walang sagot ng DPWH o ng mga kontratista sa artikulo.',
    },
    about: { projects: ['24CC0195', '24CC0356', '24CC0025'], contractors: ['pcab-48517', 'pcab-46535'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'philstar-2026-01-21-coa-4-bulacan',
    url: 'https://www.philstar.com/headlines/2026/01/21/2502397/coa-flags-4-bulacan-flood-control-projects',
    image: 'https://media.philstar.com/photos/2026/01/20/3_2026-01-20_21-50-00.jpg',
    title: 'COA flags 4 Bulacan flood control projects',
    outlet: 'The Philippine Star',
    publishedAt: '2026-01-21',
    lang: 'en',
    note: {
      en: 'COA reported four riverbank-protection projects of the DPWH Bulacan 1st District to the ICI, three by Wawao Builders and one by Darcy and Anna Builders & Trading. It found structures relocated without authority or missing from the approved sites, including in Santa Cruz, Guiguinto (24CC0052) and Iba-Ibayo, Hagonoy (24CC0014). The article reports no response from the contractors.',
      fil: 'Iniulat ng COA sa ICI ang apat na proyektong riverbank protection ng DPWH Bulacan 1st District, tatlo ng Wawao Builders at isa ng Darcy and Anna Builders & Trading. Natuklasan nitong may mga istrukturang inilipat nang walang pahintulot o wala sa aprubadong lugar, kasama sa Santa Cruz, Guiguinto (24CC0052) at Iba-Ibayo, Hagonoy (24CC0014). Walang iniulat na sagot ng mga kontratista.',
    },
    about: { projects: ['24CC0052', '24CC0014'], contractors: ['pcab-46535', 'pcab-38559'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'mb-2026-01-16-ombudsman-revilla-pandi',
    url: 'https://mb.com.ph/2026/01/16/non-bailable-malversation-of-public-funds-graft-cases-filed-before-sandiganbayan-against-ex-sen-bong-revilla-other-accused',
    image: 'https://mb.com.ph/manilabulletin/uploads/images/2026/01/16/72384.webp',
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
    image: 'https://images.assettype.com/tribune/2025-12-19/fwwnxqy0/viberimage2025-12-1913-33-44-214.jpg?w=1200&auto=format&q=70&rect=0%2C184%2C1241%2C698&h=675&fit=crop',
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
    image: 'https://cf-images.assettype.com/sunstar%2F2025-10-16%2Fjcumvzg5%2FDiscaya-couple.jpg?rect=0%2C44%2C750%2C394&w=1200&ar=40%3A21&auto=format%2Ccompress&ogImage=true&mode=crop&enlarge=true&overlay=false&overlay_position=bottom&overlay_width=100',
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
    image: 'https://images.gmanews.tv/webpics/2025/11/2025-08-20_–_Economic_sabotage_charges_eyed_vs_Bulacan_contractor_PBBM_orders_probe_on_P55_M_ghost_flood_control_project_(02)_2025_11_12_11_19_40.jpg',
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
    image: 'https://media.philstar.com/photos/2025/11/05/132025-10-2122-31-352025-10-3023-20-25_2025-11-05_22-57-24.jpg',
    title: 'ICI flags ex-DPWH chief, others over non-existent Bulacan P95-M flood project',
    outlet: 'Philstar.com',
    publishedAt: '2025-11-06',
    lang: 'en',
    note: {
      en: 'In its fourth interim report to the Ombudsman, the Independent Commission for Infrastructure said a slope-protection project in Barangay Bambang, Bocaue, was paid ₱98,998,749.59 and certified complete, but no work was found at the approved site. The commission called its findings preliminary.',
      fil: 'Sa ikaapat na interim report nito sa Ombudsman, sinabi ng Independent Commission for Infrastructure na binayaran ng ₱98,998,749.59 at sinertipikahang tapos ang isang proyektong slope protection sa Barangay Bambang, Bocaue, pero walang nakitang trabaho sa aprubadong lugar. Paunang resulta pa lang daw ito, ayon sa komisyon.',
    },
    about: { projects: ['24CC0149'], contractors: ['pcab-34061', 'pcab-55228'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'philstar-2025-11-04-ici-topnotch-bulacan',
    url: 'https://www.philstar.com/headlines/2025/11/04/2484794/ici-flags-dpwh-topnotch-over-unbuilt-p72-m-bulacan-flood-control-project',
    image: 'https://media.philstar.com/photos/2025/10/30/132025-10-2122-31-35_2025-10-30_23-20-25.jpg',
    title: 'ICI flags DPWH, Topnotch over unbuilt P72-M Bulacan flood control project',
    outlet: 'Philstar.com',
    publishedAt: '2025-11-04',
    lang: 'en',
    note: {
      en: 'The Independent Commission for Infrastructure told the Ombudsman that a riverbank-protection project in Plaridel (contract 25CC0148) was paid in full but not built at its approved site. The commission called its findings preliminary.',
      fil: 'Iniulat ng Independent Commission for Infrastructure sa Ombudsman na bayad nang buo ang isang proyektong riverbank protection sa Plaridel (kontrata 25CC0148) pero hindi itinayo sa aprubadong lugar nito. Paunang resulta pa lang daw ito, ayon sa komisyon.',
    },
    about: { projects: ['25CC0148'], contractors: ['pcab-34061'], provinces: ['Bulacan'], categories: FLOOD },
  },
  {
    id: 'tribune-2025-10-24-coa-p309m-bulacan',
    url: 'https://tribune.net.ph/2025/10/24/coa-flags-p309m-ghost-flood-projects-in-bulacan',
    image: 'https://images.assettype.com/tribune/2025-10-24/pdzr86s1/DPWH-building-facade.webp?w=1200&auto=format&q=70&rect=0%2C0%2C1280%2C720&h=675&fit=crop',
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
    image: 'https://mb.com.ph/manilabulletin/uploads/images/2025/10/02/47419.webp',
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
    image: 'https://media.philstar.com/photos/2025/09/29/zaldy-co-ici_2025-09-29_16-57-44.jpg',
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
    image: 'https://cf-images.assettype.com/sunstar%2F2025-09-18%2Fhnp5gjis%2FBrice-Hernandez-and-Jaypee-Mendoza.jpg?w=1200&ar=40%3A21&auto=format%2Ccompress&ogImage=true&mode=crop&enlarge=true&overlay=false&overlay_position=bottom&overlay_width=100',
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
    image: 'https://mb.com.ph/manilabulletin/uploads/images/2025/08/19/35877.webp',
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
