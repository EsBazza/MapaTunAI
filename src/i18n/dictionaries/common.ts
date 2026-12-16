// Site-wide strings: header, footer, page shell, language switch, metadata.
const en = {
  siteTitle: "MapaTunAI: Mapping what's real",
  siteDescription:
    'Every DPWH public works contract in the Philippines, checked against satellite photos and reports from people who live near the site.',
  skipToContent: 'Skip to content',
  home: 'MapaTunAI home',
  nav: { primary: 'Primary', map: 'Map', search: 'Search', contractors: 'Contractors' },
  /** The theme button names what it switches to. */
  theme: { toDark: 'Dark mode', toLight: 'Light mode' },
  language: {
    label: 'Language',
    /** Shown on the switch: the language you would go to. */
    switchTo: 'Filipino',
    switchToShort: 'FIL',
    switchToFull: 'Basahin sa Filipino',
  },
  footer: {
    about: 'An independent, public-interest project built by',
    notAffiliated: 'Not affiliated with DPWH or any government agency.',
    explore: 'Explore',
    aboutTitle: 'About',
    label: 'Footer',
    home: 'MapaTunAI home',
    mission: 'Every DPWH project on one map, with the warning signs in the record and reports from people who live nearby.',
    links: {
      map: 'National map',
      search: 'Search projects',
      areas: 'Area report cards',
      contractors: 'Contractors',
      data: 'About the data',
      gaps: 'What the records leave out',
      how: 'How it works',
    },
    fineprint: (year: number) =>
      `© ${year} MapaTunAI by UA HOW 2. Contract figures come from public DPWH records. Satellite imagery: Esri World Imagery Wayback. Citizen reports are from SMS-verified reporters and are their own accounts.`,
  },
  somethingWrong: 'Something went wrong',
  projectsWord: 'projects',
  pageMeta: {
    map: { title: 'National map | MapaTunAI', description: 'Every DPWH project with an exact pin, on one map: zoom into your region, province or town, or find the projects near you.' },
    search: { title: 'Search projects and contractors | MapaTunAI', description: 'Search DPWH projects by place, kind of work, year, contractor or contract ID, in English or Filipino.' },
    contractors: { title: 'Contractors | MapaTunAI', description: 'Every company that won DPWH contracts: how much, where, and how many were cancelled or never started.' },
  },
  loading: 'Loading…',
  showMore: 'Show more',
  previous: 'Previous',
  next: 'Next',
  pages: 'Pages',
  pageOf: (n: number, total: string) => `Page ${n} of ${total}`,
  breadcrumb: 'Breadcrumb',
  tryAgain: 'Try again',
  rows: {
    approximate: ' (approximate)',
    noLocation: 'Location not confirmed',
    unknownContractor: 'Unknown contractor',
    done: (pct: number) => `${pct}% done`,
    warnings: 'Warning signs',
    contracts: (n: number): string => (n === 1 ? 'contract' : 'contracts'),
    avgDone: (pct: number) => `${pct}% average work done`,
    revoked: 'Licence marked revoked',
    cancelled: (n: string) => `${n} cancelled`,
  },
  news: {
    title: 'In the news',
    intro:
      'What news outlets have reported. These are their claims, not ours: MapaTunAI hasn’t checked them, and the record on this page comes from DPWH.',
    aboutProject: 'About this project',
    aboutContractor: 'About its contractor',
    aboutArea: (place: string) => `About similar projects in ${place}`,
    aboutPlace: (place: string) => `About projects in ${place}`,
    inEnglish: 'In English',
    projectsIn: 'Projects in this report',
    homeEyebrow: 'Look closer',
    homeTitle: 'In the news: projects you can check',
    more: (n: number) => `Show ${n} more ${n === 1 ? 'report' : 'reports'}`,
    opens: '(opens the news site)',
    homeIntro:
      'Flood-control projects under investigation, as reported in the news. Each report lists the projects it names: open one to see DPWH’s record, satellite photos of the site and what residents report. The claims are the outlets’; MapaTunAI hasn’t checked them.',
  },
  notFound: {
    title: "We couldn't find that page",
    body: 'The link may be old, or the address may have a typo.',
    home: 'Go to the home page',
    map: 'Open the map',
  },
};

export type CommonDict = typeof en;

const fil: CommonDict = {
  siteTitle: 'MapaTunAI: Ang totoo, nakamapa',
  siteDescription:
    'Bawat kontrata ng DPWH sa Pilipinas, sinusuri gamit ang satellite photo at ulat ng mga taong nakatira malapit sa proyekto.',
  skipToContent: 'Lumaktaw sa nilalaman',
  home: 'Home ng MapaTunAI',
  nav: { primary: 'Pangunahin', map: 'Mapa', search: 'Hanapin', contractors: 'Kontratista' },
  theme: { toDark: 'Madilim na tema', toLight: 'Maliwanag na tema' },
  language: {
    label: 'Wika',
    switchTo: 'English',
    switchToShort: 'EN',
    switchToFull: 'Read in English',
  },
  footer: {
    about: 'Isang malayang proyekto para sa publiko, gawa ng',
    notAffiliated: 'Hindi kaugnay ng DPWH o ng anumang ahensiya ng gobyerno.',
    explore: 'Tuklasin',
    aboutTitle: 'Tungkol',
    label: 'Footer',
    home: 'Home ng MapaTunAI',
    mission: 'Bawat proyekto ng DPWH sa iisang mapa, kasama ang mga babala sa record at mga report ng mga taong nakatira malapit.',
    links: {
      map: 'Pambansang mapa',
      search: 'Maghanap ng proyekto',
      areas: 'Report card ng mga lugar',
      contractors: 'Mga kontratista',
      data: 'Tungkol sa datos',
      gaps: 'Ang wala sa record',
      how: 'Paano ito gumagana',
    },
    fineprint: (year) =>
      `© ${year} MapaTunAI ng UA HOW 2. Galing sa pampublikong record ng DPWH ang mga halaga ng kontrata. Satellite imagery: Esri World Imagery Wayback. Ang mga report ng mamamayan ay mula sa mga reporter na na-verify sa SMS, at sarili nilang salaysay.`,
  },
  somethingWrong: 'May nangyaring mali',
  projectsWord: 'proyekto',
  pageMeta: {
    map: { title: 'Pambansang mapa | MapaTunAI', description: 'Bawat proyekto ng DPWH na may eksaktong pin, sa iisang mapa: mag-zoom sa rehiyon, probinsiya o bayan mo, o hanapin ang mga proyektong malapit sa iyo.' },
    search: { title: 'Maghanap ng proyekto at kontratista | MapaTunAI', description: 'Maghanap ng proyekto ng DPWH ayon sa lugar, uri ng trabaho, taon, kontratista o contract ID, sa Filipino o English.' },
    contractors: { title: 'Mga kontratista | MapaTunAI', description: 'Bawat kompanyang nanalo ng kontrata sa DPWH: magkano, saan, at ilan ang kinansela o hindi nasimulan.' },
  },
  loading: 'Naglo-load…',
  showMore: 'Magpakita pa',
  previous: 'Nakaraan',
  next: 'Susunod',
  pages: 'Mga pahina',
  pageOf: (n, total) => `Pahina ${n} sa ${total}`,
  breadcrumb: 'Breadcrumb',
  tryAgain: 'Subukan ulit',
  rows: {
    approximate: ' (tantiya)',
    noLocation: 'Hindi kumpirmado ang lokasyon',
    unknownContractor: 'Hindi kilalang kontratista',
    done: (pct) => `${pct}% tapos`,
    warnings: 'Mga babala',
    contracts: () => 'kontrata',
    avgDone: (pct) => `${pct}% karaniwang natapos`,
    revoked: 'Minarkahang revoked ang lisensiya',
    cancelled: (n) => `${n} kinansela`,
  },
  news: {
    title: 'Sa balita',
    intro:
      'Ang iniulat ng mga news outlet. Sila ang may sabi nito, hindi kami: hindi ito sinuri ng MapaTunAI, at galing sa DPWH ang record sa pahinang ito.',
    aboutProject: 'Tungkol sa proyektong ito',
    aboutContractor: 'Tungkol sa kontratista nito',
    aboutArea: (place) => `Tungkol sa mga katulad na proyekto sa ${place}`,
    aboutPlace: (place) => `Tungkol sa mga proyekto sa ${place}`,
    inEnglish: 'Nasa Ingles',
    projectsIn: 'Mga proyekto sa ulat na ito',
    homeEyebrow: 'Suriin',
    homeTitle: 'Sa balita: mga proyektong masusuri mo',
    more: (n) => `Ipakita ang ${n} pang ulat`,
    opens: '(bubuksan ang news site)',
    homeIntro:
      'Mga proyektong flood control na iniimbestigahan, ayon sa mga balita. Nakalista sa bawat ulat ang mga proyektong binanggit nito: buksan ang isa para makita ang record ng DPWH, mga satellite photo ng lugar at ang iniulat ng mga residente. Sa mga outlet ang mga paratang; hindi ito sinuri ng MapaTunAI.',
  },
  notFound: {
    title: 'Hindi namin mahanap ang pahinang iyan',
    body: 'Maaaring luma na ang link, o may mali sa address.',
    home: 'Pumunta sa home page',
    map: 'Buksan ang mapa',
  },
};

const dictionary = { en, fil };
export default dictionary;
