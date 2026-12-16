// Home page.
const en = {
  heroTitle: "Mapping what's real",
  heroBody: 'Every DPWH public works contract, checked against satellite photos and reports from people who live nearby.',
  search: {
    label: 'Search projects',
    placeholder: 'Town or project name',
    button: 'Search',
    nearMe: 'Projects near me',
    orTry: 'or try',
    exampleFlood: 'flood control',
    exampleFloodQuery: 'flood control',
  },
  totals: {
    contracts: 'public works contracts',
    amounts: 'in contract amounts',
    flagged: 'with a warning sign in the record',
    source: 'Source: DPWH public records',
    updated: (date: string) => `, last updated ${date}`,
    about: 'About the data',
  },
  how: {
    title: 'How it works',
    body: 'Every project page puts three sources side by side, so you can judge for yourself.',
    items: [
      { title: 'The record', body: 'What DPWH says: the money, the contractor, the dates and how much work is done.' },
      { title: 'People nearby', body: (km: number) => `Photos from people within ${km} km of the site, each confirmed with a text code.` },
      { title: 'From above', body: 'Satellite photos of the spot from before work started and from today.' },
    ],
    note: 'No single source is proof. A warning sign is a question for the record, not proof of wrongdoing.',
  },
  regions: {
    title: 'Warning signs by region',
    body: 'Regions ranked by the share of projects with at least one warning sign. Open one for its report card.',
    errorBefore: 'Regional figures could not be loaded right now. The',
    errorMap: 'map',
    errorAfter: 'still works.',
    colRegion: 'Region',
    colProjects: 'Projects',
    colFlagged: 'With warnings',
    colShare: 'Share with warnings',
    colAmounts: 'Contract amounts',
    otherAreas: 'Other areas',
    ofProjects: (flagged: string, count: string) => `${flagged} of ${count} projects`,
    footnote: (unplaced: string) =>
      `Counted from each project's saved location, which is approximate for some projects. ${unplaced} projects have no confirmed region and are not counted here. These are the same figures as the Areas pages.`,
    allAreas: 'Every province, city and town',
    showAll: (n: number) => `Show all ${n} regions`,
  },
  countryMap: {
    errorBefore: 'The country overview could not be loaded. The',
    errorMap: 'map',
    errorAfter: 'still works.',
    hover: (projects: string, flagged: string) => `${projects} projects · ${flagged} with warning signs`,
    hint3dDesktop: 'Drag to turn. Click a province to open it on the map.',
    hint3dTouch: 'Tap a province, tap again to open it.',
    hintFlat: 'Choose a province to open it on the map.',
    view3d: 'View in 3D',
    caption3d: 'One column per province, sized by number of projects.',
    captionFlat: 'One dot per province, sized by number of projects.',
    levels: { more: 'More warning signs', some: 'Some warning signs', few: 'Few warning signs' },
    mapLabel: 'Map of provinces by number of projects',
    provinceLabel: (name: string, projects: string, share: string) =>
      `${name}: ${projects} projects, ${share}% with warning signs. Open on the map.`,
  },
  aboutData: {
    // The rest of this section reuses the /data page's strings.
    more: 'Sources, gaps and imports',
  },
  bridge: {
    title: 'Know a project that was never built?',
    body: 'Find it on the map, compare the satellite photos, and send a report with a photo from the site. Every report helps keep the record honest.',
    map: 'Find it on the map',
    search: 'Search projects',
    built: 'Built as promised',
    rebuild: 'Rebuild the bridge',
  },
};

export type LandingDict = typeof en;

const fil: LandingDict = {
  heroTitle: 'Ang totoo, nakamapa',
  heroBody:
    'Bawat kontrata ng DPWH para sa public works, sinusuri gamit ang satellite photo at ulat ng mga taong nakatira sa malapit.',
  search: {
    label: 'Maghanap ng proyekto',
    placeholder: 'Bayan o pangalan ng proyekto',
    button: 'Hanapin',
    nearMe: 'Mga proyektong malapit sa akin',
    orTry: 'o subukan ang',
    exampleFlood: 'flood control',
    exampleFloodQuery: 'flood control',
  },
  totals: {
    contracts: 'kontrata sa public works',
    amounts: 'kabuuang halaga ng kontrata',
    flagged: 'may babala sa record',
    source: 'Pinagmulan: pampublikong record ng DPWH',
    updated: (date) => `, huling na-update noong ${date}`,
    about: 'Tungkol sa datos',
  },
  how: {
    title: 'Paano ito gumagana',
    body: 'Sa bawat pahina ng proyekto, magkakatabi ang tatlong pinagmulan para ikaw mismo ang humusga.',
    items: [
      { title: 'Ang record', body: 'Ang sinasabi ng DPWH: ang pera, ang contractor, ang mga petsa at kung gaano karami na ang natapos.' },
      { title: 'Mga nasa malapit', body: (km) => `Mga litrato mula sa mga taong nasa loob ng ${km} km ng site, bawat isa kumpirmado ng text code.` },
      { title: 'Mula sa itaas', body: 'Mga satellite photo ng lugar bago nagsimula ang trabaho at ngayon.' },
    ],
    note: 'Walang iisang pinagmulan na patunay na. Ang babala ay tanong sa record, hindi patunay ng katiwalian.',
  },
  regions: {
    title: 'Mga babala ayon sa rehiyon',
    body: 'Nakaayos ang mga rehiyon ayon sa bahagi ng mga proyektong may kahit isang babala. Buksan ang isa para sa report card nito.',
    errorBefore: 'Hindi ma-load ang mga numero ng rehiyon sa ngayon. Gumagana pa rin ang',
    errorMap: 'mapa',
    errorAfter: '.',
    colRegion: 'Rehiyon',
    colProjects: 'Proyekto',
    colFlagged: 'May babala',
    colShare: 'Bahaging may babala',
    colAmounts: 'Halaga ng kontrata',
    otherAreas: 'Iba pang lugar',
    ofProjects: (flagged, count) => `${flagged} sa ${count} proyekto`,
    footnote: (unplaced) =>
      `Binilang ayon sa naka-save na lokasyon ng bawat proyekto, na tantiya lang para sa ilan. ${unplaced} proyekto ang walang tiyak na rehiyon at hindi kasama rito. Pareho ito ng mga numero sa mga pahina ng Mga Lugar.`,
    allAreas: 'Bawat probinsiya, lungsod at bayan',
    showAll: (n) => `Ipakita ang lahat ng ${n} rehiyon`,
  },
  countryMap: {
    errorBefore: 'Hindi ma-load ang buod ng bansa. Gumagana pa rin ang',
    errorMap: 'mapa',
    errorAfter: '.',
    hover: (projects, flagged) => `${projects} proyekto · ${flagged} may babala`,
    hint3dDesktop: 'I-drag para iikot. I-click ang probinsiya para buksan ito sa mapa.',
    hint3dTouch: 'I-tap ang probinsiya, i-tap ulit para buksan.',
    hintFlat: 'Pumili ng probinsiya para buksan ito sa mapa.',
    view3d: 'Tingnan sa 3D',
    caption3d: 'Isang haligi bawat probinsiya, ayon sa dami ng proyekto.',
    captionFlat: 'Isang tuldok bawat probinsiya, ayon sa dami ng proyekto.',
    levels: { more: 'Mas maraming babala', some: 'May ilang babala', few: 'Kaunting babala' },
    mapLabel: 'Mapa ng mga probinsiya ayon sa dami ng proyekto',
    provinceLabel: (name, projects, share) =>
      `${name}: ${projects} proyekto, ${share}% may babala. Buksan sa mapa.`,
  },
  aboutData: {
    // The rest of this section reuses the /data page's strings.
    more: 'Mga pinagmulan, kakulangan at kamakailang import',
  },
  bridge: {
    title: 'May alam kang proyektong hindi naitayo?',
    body: 'Hanapin ito sa mapa, ikumpara ang mga satellite photo, at magpadala ng report na may litrato mula sa site. Bawat report ay tumutulong para manatiling tapat ang record.',
    map: 'Hanapin sa mapa',
    search: 'Maghanap ng proyekto',
    built: 'Naitayo gaya ng ipinangako',
    rebuild: 'Itayo ulit ang tulay',
  },
};

const dictionary = { en, fil };
export default dictionary;
