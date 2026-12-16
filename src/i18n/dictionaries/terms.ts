// Shared words for DPWH data: statuses, kinds of work, warning signs. The stored
// values stay as DPWH publishes them; only what people read changes.
const en = {
  status: {
    'On-Going': 'Ongoing',
    Completed: 'Completed',
    'For Procurement': 'For procurement',
    'Not Yet Started': 'Not yet started',
    Terminated: 'Terminated',
    Suspended: 'Suspended',
    Ongoing: 'Ongoing',
    Other: 'Other',
  } as Record<string, string>,
  category: {
    Roads: 'Roads',
    Bridges: 'Bridges',
    'Flood Control and Drainage': 'Flood control and drainage',
    'Buildings and Facilities': 'Buildings and facilities',
    'Water Provision and Storage': 'Water supply and storage',
  } as Record<string, string>,
  flags: {
    overpaid: 'Paid but little work done',
    stalled: 'No progress for 6+ months',
    overdue: 'Past deadline',
    neverStarted: 'Hasn’t started',
    paymentPending: 'Payment not yet released',
  },
  /** Chips the search reads from a query (src/lib/search/parse.ts labels). */
  searchChip: {
    Completed: 'Completed',
    Ongoing: 'Ongoing',
    Cancelled: 'Cancelled',
    'For procurement': 'For procurement',
    'Hasn’t started': 'Hasn’t started',
    'Any warning sign': 'Any warning sign',
    Roads: 'Roads',
    Bridges: 'Bridges',
    'Flood control': 'Flood control',
    Buildings: 'Buildings',
    'Water supply': 'Water supply',
  } as Record<string, string>,
  placeKinds: { region: 'region', province: 'province', 'city or town': 'city or town', towns: 'towns', places: 'places' } as Record<string, string>,
  locationNotes: {
    RECORD: 'No exact pin yet. The province comes from the DPWH record.',
    OFFICE: 'No exact pin yet. The province comes from the DPWH office that runs this project.',
    NAME: 'No exact pin yet. The province is named in the project title.',
    REGION_ONLY: 'No exact pin yet. Only the region is known, from the DPWH office that runs this project.',
    UNKNOWN: "We don't know where this project is yet.",
    CROWD: 'Pin placed by verified visitors who stood at the site.',
  } as Record<string, string>,
  year: (y: string) => `Year ${y}`,
  contract: (id: string) => `Contract ${id}`,
  notices: {
    late: 'DPWH doesn’t publish target dates yet, so we can’t tell which projects are late. Showing every match instead.',
    stalled: 'DPWH doesn’t publish when work last moved, so we can’t tell which projects stalled. Showing every match instead.',
    payment:
      'DPWH doesn’t publish payment amounts yet, so we can’t compare money paid with work done. Showing every match instead.',
  },
};

export type TermsDict = typeof en;

const fil: TermsDict = {
  status: {
    'On-Going': 'Ginagawa',
    Completed: 'Tapos na',
    'For Procurement': 'Nasa procurement',
    'Not Yet Started': 'Hindi pa nasisimulan',
    Terminated: 'Kinansela',
    Suspended: 'Suspendido',
    Ongoing: 'Ginagawa',
    Other: 'Iba pa',
  },
  category: {
    Roads: 'Kalsada',
    Bridges: 'Tulay',
    'Flood Control and Drainage': 'Flood control at drainage',
    'Buildings and Facilities': 'Gusali at pasilidad',
    'Water Provision and Storage': 'Patubig at imbakan ng tubig',
  },
  flags: {
    overpaid: 'Bayad na pero kaunti ang natapos',
    stalled: 'Walang usad nang 6+ buwan',
    overdue: 'Lampas na sa deadline',
    neverStarted: 'Hindi pa nasisimulan',
    paymentPending: 'Hindi pa nailalabas ang bayad',
  },
  searchChip: {
    Completed: 'Tapos na',
    Ongoing: 'Ginagawa',
    Cancelled: 'Kinansela',
    'For procurement': 'Nasa procurement',
    'Hasn’t started': 'Hindi pa nasisimulan',
    'Any warning sign': 'May kahit anong babala',
    Roads: 'Kalsada',
    Bridges: 'Tulay',
    'Flood control': 'Flood control',
    Buildings: 'Gusali',
    'Water supply': 'Patubig',
  },
  placeKinds: { region: 'rehiyon', province: 'probinsiya', 'city or town': 'lungsod o bayan', towns: 'bayan', places: 'lugar' },
  locationNotes: {
    RECORD: 'Wala pang eksaktong pin. Galing sa record ng DPWH ang probinsiya.',
    OFFICE: 'Wala pang eksaktong pin. Galing ang probinsiya sa opisina ng DPWH na humahawak sa proyektong ito.',
    NAME: 'Wala pang eksaktong pin. Nakasaad ang probinsiya sa titulo ng proyekto.',
    REGION_ONLY: 'Wala pang eksaktong pin. Rehiyon lang ang alam, mula sa opisina ng DPWH na humahawak sa proyektong ito.',
    UNKNOWN: 'Hindi pa namin alam kung nasaan ang proyektong ito.',
    CROWD: 'Inilagay ang pin ng mga na-verify na bisitang tumayo mismo sa site.',
  },
  year: (y) => `Taong ${y}`,
  contract: (id) => `Kontrata ${id}`,
  notices: {
    late: 'Hindi pa naglalabas ang DPWH ng target na petsa, kaya hindi namin masabi kung aling proyekto ang huli. Ipinapakita na lang ang lahat ng tugma.',
    stalled: 'Hindi inilalabas ng DPWH kung kailan huling umusad ang trabaho, kaya hindi namin masabi kung alin ang natengga. Ipinapakita na lang ang lahat ng tugma.',
    payment:
      'Hindi pa naglalabas ang DPWH ng halaga ng bayad, kaya hindi namin maikumpara ang perang naibayad sa natapos na trabaho. Ipinapakita na lang ang lahat ng tugma.',
  },
};

const dictionary = { en, fil };
export default dictionary;
