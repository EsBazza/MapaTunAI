// /areas and the area report cards.
type Level = 'REGION' | 'PROVINCE' | 'CITY';

const en = {
  index: {
    title: 'Areas',
    body: 'A report card for each region, province, city and town. Pick a region to start.',
    totals: (projects: string, amount: string, share: string) => `${projects} projects · ${amount} · ${share} with warning signs`,
    regionReport: (share: string) => `Region report: ${share} with warning signs`,
    projects: 'projects',
    warnings: 'with warning signs',
    provinces: (n: number) => `${n} ${n === 1 ? 'province' : 'provinces'}`,
    browseTitle: 'Provinces in each region',
  },
  ranking: {
    title: 'Warning signs by region',
    body: 'Regions ranked by the share of projects with at least one warning sign. Open one for its report card.',
    colRegion: 'Region',
    colProjects: 'Projects',
    colFlagged: 'With warnings',
    colShare: 'Share with warnings',
    colAmounts: 'Contract amounts',
    ofProjects: (flagged: string, count: string) => `${flagged} of ${count} projects`,
    footnote: (unplaced: string) =>
      `Counted from each project's saved location, which is approximate for some projects. ${unplaced} projects have no confirmed region and are not counted here.`,
    showAll: (n: number) => `Show all ${n} regions`,
  },
  crumb: 'Areas',
  levelLine: (level: Level, parent: string | null) => {
    const label = { REGION: 'Region', PROVINCE: 'Province', CITY: 'City or town' }[level];
    return parent ? `${label} in ${parent}` : label;
  },
  stats: {
    projects: 'Projects',
    amounts: 'Contract amounts',
    flagged: 'With warning signs',
    nProjects: (n: string) => `${n} projects`,
    cancelled: 'Cancelled',
    notStarted: 'Hasn’t started',
    due90: 'Due 90+ days ago',
    exactPin: 'Exact pin',
  },
  countedCity: 'A project counts in a city or town only when it has an exact pin; the others are counted in their province. ',
  countedOther: 'Projects are counted where their saved location puts them. ',
  disclaimer: 'Based on DPWH records. Warning signs are things to check, not findings of wrongdoing.',
  openMap: 'Open on map',
  searchThese: 'Search these projects',
  byYear: 'Projects by year',
  byYearLabel: (name: string) => `Projects in ${name} each year`,
  byYearNote: 'The year in each project’s DPWH record. The latest year is still being added to.',
  byStatus: 'By status',
  statuses: { completed: 'Completed', ongoing: 'Ongoing', cancelled: 'Cancelled', other: 'Not started or in procurement' },
  topContractors: 'Contractors that won the most',
  noContractors: 'No contractor is linked to these projects yet.',
  contractorProjects: (n: number) => `${n.toLocaleString('en-PH')} ${n === 1 ? 'project' : 'projects'}`,
  contractorCancelled: (n: string) => ` · ${n} cancelled`,
  licenceRevoked: ' · licence revoked',
  contractorsNote: 'By contract amounts here. A shared contract counts in full for each partner.',
  flaggedTitle: 'Projects with warning signs',
  inTotal: (n: string) => `${n} in total`,
  noneFlagged: (name: string) => `No project in ${name} shows a warning sign in DPWH’s records.`,
  flaggedOrderMore: (n: number) => `${n} of them: most warning signs first, then the largest contract amounts.`,
  flaggedOrder: 'Most warning signs first, then the largest contract amounts.',
  cancelledStatus: 'Cancelled',
  provinces: 'Provinces',
  cities: 'Cities and towns',
  cols: { name: 'Name', projects: 'Projects', warnings: 'Warnings', amounts: 'Amounts' },
  mobileKey: 'Projects · share with warning signs. ',
  outsideRegion: (n: number) => `${n.toLocaleString('en-PH')} more ${n === 1 ? 'project has' : 'projects have'} no confirmed province.`,
  outsideProvince: (n: number) =>
    `${n.toLocaleString('en-PH')} more ${n === 1 ? 'project has' : 'projects have'} no exact pin, so ${n === 1 ? 'it is' : 'they are'} not in a city or town yet.`,
  notFound: {
    title: "We couldn't find this area",
    all: 'See all areas',
    body: 'The name in the link may be spelled differently from DPWH’s records. Pick the region or province from the list instead.',
  },
  meta: {
    indexTitle: 'Areas | MapaTunAI',
    indexDescription: 'A report card for every region, province, city and town: DPWH projects, contract amounts and warning signs.',
    fallbackTitle: 'Area | MapaTunAI',
    title: (name: string) => `${name}: projects and warning signs`,
    description: (line: string, projects: string, amount: string, flagged: string, cancelled: string) =>
      `${line}. ${projects} DPWH projects worth ${amount} · ${flagged} with warning signs · ${cancelled} cancelled.`,
  },
};

export type AreasDict = typeof en;

const fil: AreasDict = {
  index: {
    title: 'Mga lugar',
    body: 'Report card para sa bawat rehiyon, probinsiya, lungsod at bayan. Pumili ng rehiyon para magsimula.',
    totals: (projects, amount, share) => `${projects} proyekto · ${amount} · ${share} may babala`,
    regionReport: (share) => `Report ng rehiyon: ${share} may babala`,
    projects: 'proyekto',
    warnings: 'may babala',
    provinces: (n) => `${n} probinsiya`,
    browseTitle: 'Mga probinsiya sa bawat rehiyon',
  },
  ranking: {
    title: 'Mga babala ayon sa rehiyon',
    body: 'Nakaayos ang mga rehiyon ayon sa bahagi ng mga proyektong may kahit isang babala. Buksan ang isa para sa report card nito.',
    colRegion: 'Rehiyon',
    colProjects: 'Proyekto',
    colFlagged: 'May babala',
    colShare: 'Bahaging may babala',
    colAmounts: 'Halaga ng kontrata',
    ofProjects: (flagged, count) => `${flagged} sa ${count} proyekto`,
    footnote: (unplaced) =>
      `Binilang ayon sa naka-save na lokasyon ng bawat proyekto, na tantiya lang para sa ilan. ${unplaced} proyekto ang walang tiyak na rehiyon at hindi kasama rito.`,
    showAll: (n) => `Ipakita ang lahat ng ${n} rehiyon`,
  },
  crumb: 'Mga lugar',
  levelLine: (level, parent) => {
    const label = { REGION: 'Rehiyon', PROVINCE: 'Probinsiya', CITY: 'Lungsod o bayan' }[level];
    return parent ? `${label} sa ${parent}` : label;
  },
  stats: {
    projects: 'Proyekto',
    amounts: 'Halaga ng kontrata',
    flagged: 'May babala',
    nProjects: (n) => `${n} proyekto`,
    cancelled: 'Kinansela',
    notStarted: 'Hindi pa nasisimulan',
    due90: 'Dapat nagsimula 90+ araw na ang nakalipas',
    exactPin: 'Eksaktong pin',
  },
  countedCity: 'Binibilang lang ang proyekto sa isang lungsod o bayan kapag may eksaktong pin ito; ang iba ay binibilang sa probinsiya nila. ',
  countedOther: 'Binibilang ang mga proyekto kung saan sila inilalagay ng naka-save nilang lokasyon. ',
  disclaimer: 'Batay sa record ng DPWH. Ang mga babala ay dapat suriin, hindi patunay ng katiwalian.',
  openMap: 'Buksan sa mapa',
  searchThese: 'Hanapin ang mga proyektong ito',
  byYear: 'Mga proyekto ayon sa taon',
  byYearLabel: (name) => `Mga proyekto sa ${name} bawat taon`,
  byYearNote: 'Ang taon sa record ng DPWH ng bawat proyekto. Dinadagdagan pa ang pinakabagong taon.',
  byStatus: 'Ayon sa status',
  statuses: { completed: 'Tapos na', ongoing: 'Ginagawa', cancelled: 'Kinansela', other: 'Hindi pa nasisimulan o nasa procurement' },
  topContractors: 'Mga kontratistang pinakamalaki ang napanalunan',
  noContractors: 'Wala pang kontratistang naka-link sa mga proyektong ito.',
  contractorProjects: (n) => `${n.toLocaleString('en-PH')} proyekto`,
  contractorCancelled: (n) => ` · ${n} kinansela`,
  licenceRevoked: ' · revoked ang lisensiya',
  contractorsNote: 'Ayon sa halaga ng kontrata dito. Buong binibilang ang pinagsaluhang kontrata para sa bawat kasosyo.',
  flaggedTitle: 'Mga proyektong may babala',
  inTotal: (n) => `${n} lahat`,
  noneFlagged: (name) => `Walang proyekto sa ${name} na may babala sa record ng DPWH.`,
  flaggedOrderMore: (n) => `${n} sa kanila: pinakamaraming babala muna, saka ang pinakamalalaking halaga ng kontrata.`,
  flaggedOrder: 'Pinakamaraming babala muna, saka ang pinakamalalaking halaga ng kontrata.',
  cancelledStatus: 'Kinansela',
  provinces: 'Mga probinsiya',
  cities: 'Mga lungsod at bayan',
  cols: { name: 'Pangalan', projects: 'Proyekto', warnings: 'Babala', amounts: 'Halaga' },
  mobileKey: 'Proyekto · bahaging may babala. ',
  outsideRegion: (n) => `${n.toLocaleString('en-PH')} pang proyekto ang walang kumpirmadong probinsiya.`,
  outsideProvince: (n) =>
    `${n.toLocaleString('en-PH')} pang proyekto ang walang eksaktong pin, kaya wala pa sa isang lungsod o bayan.`,
  notFound: {
    title: 'Hindi namin mahanap ang lugar na ito',
    all: 'Tingnan lahat ng lugar',
    body: 'Maaaring iba ang baybay ng pangalan sa link kaysa sa record ng DPWH. Pumili na lang ng rehiyon o probinsiya sa listahan.',
  },
  meta: {
    indexTitle: 'Mga lugar | MapaTunAI',
    indexDescription: 'Report card para sa bawat rehiyon, probinsiya, lungsod at bayan: mga proyekto ng DPWH, halaga ng kontrata at mga babala.',
    fallbackTitle: 'Lugar | MapaTunAI',
    title: (name) => `${name}: mga proyekto at babala`,
    description: (line, projects, amount, flagged, cancelled) =>
      `${line}. ${projects} proyekto ng DPWH na nagkakahalaga ng ${amount} · ${flagged} may babala · ${cancelled} kinansela.`,
  },
};

const dictionary = { en, fil };
export default dictionary;
