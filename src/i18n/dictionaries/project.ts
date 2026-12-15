// /projects/[id]: header, money and work, warning level, timeline, metadata.
const en = {
  share: {
    button: 'Share',
    sheetTitle: 'Share this project',
    text: (title: string) => `${title}: budget, work done, and what citizens report.`,
    copied: 'Link copied',
    copyFailed: 'Couldn’t copy. Use the address bar.',
    copy: 'Copy link',
    on: (target: string) => `Share on ${target}`,
  },
  photoAlt: 'Latest satellite photo of the project site. The marker shows the recorded location.',
  photoCaption: 'Latest satellite photo · Esri Wayback',
  unknownContractor: 'Unknown contractor',
  provinceUnknown: 'Province not confirmed',
  locationUnknown: 'Location not confirmed',
  tabs: { overview: 'Overview', community: 'Citizen reports', label: 'Project sections' },
  crumbMap: 'Map',
  approximate: 'Approximate',
  missingSince: 'No longer listed by DPWH',
  missingRest: (date: string) => ` since ${date}. This is the last record DPWH published for it.`,
  and: ' and ',
  noStart: 'No start date in the record',
  to: (date: string) => ` to ${date}`,
  noTarget: 'no target date in the record',
  contract: 'Contract',
  flagsLabel: 'Warning signs from the records',
  stats: {
    amount: 'Contract amount',
    fromRecord: 'From the DPWH record',
    paid: 'Paid so far',
    budgetUnknown: 'Budget unknown',
    ofContract: (pct: number) => `${pct}% of the contract`,
    notPublished: 'Not published',
    notInData: 'Not in DPWH’s public data',
    workDone: 'Work done',
    asReported: 'As reported by DPWH',
  },
  showOnMap: 'Show on map',
  document: 'Contract document',
  noDocument: 'No contract document on file',
  asideLabel: 'Warning level and site photo',
  money: {
    title: 'Money paid vs. work done',
    workOnly: (work: number) => `Work done ${work}%`,
    both: (paid: number, work: number) => `Paid ${paid}% · Work done ${work}%`,
    paidBar: 'Money paid',
    of: (paid: string, budget: string) => `${paid} of ${budget}`,
    workBar: 'Work done (DPWH report)',
    citizenBar: 'Work done (what citizens saw)',
    noPayments: 'DPWH’s public data doesn’t include payments for this project, so we can’t compare money and work yet.',
    noBudget: 'We don’t know the budget, so we can’t compare money and work.',
    ahead: (gap: number) => `Money is ${gap} points ahead of the work. That is worth checking.`,
    behind: 'More work is reported done than has been paid. Payment is often still being processed.',
    even: 'Money paid and work done are moving at about the same pace.',
  },
  warning: {
    title: 'Warning level',
    outOf: 'out of 100',
    higher: 'Higher means worth checking',
    explainer:
      'A score from 0 to 100 made from the official records: money paid vs work done, delays, missed deadlines, and verified citizen reports. A high score means "worth checking", not proof of wrongdoing.',
    infoLabel: 'What does the warning level mean?',
    aria: (value: number, label: string, explainer: string) => `Warning level ${value} out of 100: ${label}. ${explainer}`,
  },
  timeline: {
    title: 'Timeline',
    span: (days: number) => {
      if (days < 45) return `${days} day${days === 1 ? '' : 's'}`;
      const months = Math.round(days / 30.44);
      if (months < 12) return `${months} month${months === 1 ? '' : 's'}`;
      const years = Math.floor(months / 12);
      const rest = months % 12;
      return `${years} year${years === 1 ? '' : 's'}${rest ? `, ${rest} month${rest === 1 ? '' : 's'}` : ''}`;
    },
    scheduled: (span: string) => `Scheduled to start in ${span}.`,
    complete: (span: string) => `Marked complete. Work started ${span} ago.`,
    overdue: (span: string) => `The deadline passed ${span} ago and the project is not finished.`,
    left: (span: string) => `${span} left before the deadline.`,
    noDeadline: (span: string) => `Started ${span} ago. No deadline was given.`,
    start: 'Start',
    deadline: 'Deadline',
    today: 'Today',
    report: (date: string) => `Citizen report · ${date}`,
    planned: 'Planned work period',
    past: 'Past the deadline',
    reports: (n: number) => `${n} citizen report${n === 1 ? '' : 's'}`,
  },
  satTimeline: {
    pause: 'Pause the year-by-year playback',
    play: 'Play the years in order',
    year: 'Photo year',
  },
  notFound: {
    title: "We couldn't find this project",
    search: 'Search projects',
    map: 'Open the map',
    body: 'It may not be in the DPWH records we have, or the contract ID in the link is wrong. New projects are added when the records are next updated.',
  },
  meta: {
    fallbackTitle: (id: string) => `Project ${id} | MapaTunAI`,
    fallbackDescription: 'Public infrastructure project from DPWH records: budget, work done, and citizen reports.',
    approximate: ' (approximate)',
    description: (place: string, budget: string, money: string, warning: string) =>
      `${place}. Budget ${budget}. ${money}. Warning level: ${warning}.`,
  },
};

export type ProjectDict = typeof en;

const fil: ProjectDict = {
  share: {
    button: 'I-share',
    sheetTitle: 'I-share ang proyektong ito',
    text: (title) => `${title}: budget, natapos na trabaho, at ang iniuulat ng mga mamamayan.`,
    copied: 'Nakopya ang link',
    copyFailed: 'Hindi makopya. Gamitin ang address bar.',
    copy: 'Kopyahin ang link',
    on: (target) => `I-share sa ${target}`,
  },
  photoAlt: 'Pinakabagong satellite photo ng site ng proyekto. Ipinapakita ng marker ang nakatalang lokasyon.',
  photoCaption: 'Pinakabagong satellite photo · Esri Wayback',
  unknownContractor: 'Hindi kilalang kontratista',
  provinceUnknown: 'Hindi kumpirmado ang probinsiya',
  locationUnknown: 'Hindi kumpirmado ang lokasyon',
  tabs: { overview: 'Buod', community: 'Report ng mamamayan', label: 'Mga bahagi ng proyekto' },
  crumbMap: 'Mapa',
  approximate: 'Tantiya',
  missingSince: 'Hindi na nakalista sa DPWH',
  missingRest: (date) => ` mula ${date}. Ito ang huling record na inilathala ng DPWH para dito.`,
  and: ' at ',
  noStart: 'Walang petsa ng simula sa record',
  to: (date) => ` hanggang ${date}`,
  noTarget: 'walang target na petsa sa record',
  contract: 'Kontrata',
  flagsLabel: 'Mga babala mula sa record',
  stats: {
    amount: 'Halaga ng kontrata',
    fromRecord: 'Mula sa record ng DPWH',
    paid: 'Naibayad na',
    budgetUnknown: 'Hindi alam ang budget',
    ofContract: (pct) => `${pct}% ng kontrata`,
    notPublished: 'Hindi nailathala',
    notInData: 'Wala sa pampublikong datos ng DPWH',
    workDone: 'Natapos na',
    asReported: 'Ayon sa ulat ng DPWH',
  },
  showOnMap: 'Ipakita sa mapa',
  document: 'Dokumento ng kontrata',
  noDocument: 'Walang dokumento ng kontrata sa file',
  asideLabel: 'Antas ng babala at litrato ng site',
  money: {
    title: 'Perang naibayad laban sa natapos na trabaho',
    workOnly: (work) => `Natapos ${work}%`,
    both: (paid, work) => `Naibayad ${paid}% · Natapos ${work}%`,
    paidBar: 'Perang naibayad',
    of: (paid, budget) => `${paid} sa ${budget}`,
    workBar: 'Natapos (ulat ng DPWH)',
    citizenBar: 'Natapos (nakita ng mamamayan)',
    noPayments: 'Walang datos sa bayad ang pampublikong datos ng DPWH para sa proyektong ito, kaya hindi pa namin maikumpara ang pera at trabaho.',
    noBudget: 'Hindi namin alam ang budget, kaya hindi namin maikumpara ang pera at trabaho.',
    ahead: (gap) => `Nauuna ang pera nang ${gap} puntos sa trabaho. Dapat itong suriin.`,
    behind: 'Mas maraming trabaho ang iniulat na tapos kaysa sa naibayad. Kadalasan, pinoproseso pa ang bayad.',
    even: 'Halos magkasabay ang perang naibayad at ang natapos na trabaho.',
  },
  warning: {
    title: 'Antas ng babala',
    outOf: 'sa 100',
    higher: 'Mas mataas = mas dapat suriin',
    explainer:
      'Iskor mula 0 hanggang 100 batay sa opisyal na record: perang naibayad laban sa natapos na trabaho, mga pagkaantala, lampas na deadline, at mga na-verify na report ng mamamayan. Ang mataas na iskor ay nangangahulugang "dapat suriin", hindi patunay ng katiwalian.',
    infoLabel: 'Ano ang ibig sabihin ng antas ng babala?',
    aria: (value, label, explainer) => `Antas ng babala ${value} sa 100: ${label}. ${explainer}`,
  },
  timeline: {
    title: 'Timeline',
    span: (days) => {
      if (days < 45) return `${days} araw`;
      const months = Math.round(days / 30.44);
      if (months < 12) return `${months} buwan`;
      const years = Math.floor(months / 12);
      const rest = months % 12;
      return `${years} taon${rest ? ` at ${rest} buwan` : ''}`;
    },
    scheduled: (span) => `Nakatakdang magsimula sa loob ng ${span}.`,
    complete: (span) => `Minarkahang tapos. Nagsimula ang trabaho ${span} na ang nakalipas.`,
    overdue: (span) => `Lumampas ang deadline ${span} na ang nakalipas at hindi pa tapos ang proyekto.`,
    left: (span) => `${span} na lang bago ang deadline.`,
    noDeadline: (span) => `Nagsimula ${span} na ang nakalipas. Walang ibinigay na deadline.`,
    start: 'Simula',
    deadline: 'Deadline',
    today: 'Ngayon',
    report: (date) => `Report ng mamamayan · ${date}`,
    planned: 'Nakaplanong panahon ng trabaho',
    past: 'Lampas sa deadline',
    reports: (n) => `${n} report ng mamamayan`,
  },
  satTimeline: {
    pause: 'I-pause ang pagpapakita bawat taon',
    play: 'Ipakita ang mga taon nang sunod-sunod',
    year: 'Taon ng litrato',
  },
  notFound: {
    title: 'Hindi namin mahanap ang proyektong ito',
    search: 'Maghanap ng proyekto',
    map: 'Buksan ang mapa',
    body: 'Maaaring wala ito sa record ng DPWH na hawak namin, o mali ang contract ID sa link. Idinadagdag ang mga bagong proyekto sa susunod na update ng record.',
  },
  meta: {
    fallbackTitle: (id) => `Proyekto ${id} | MapaTunAI`,
    fallbackDescription: 'Pampublikong proyektong imprastruktura mula sa record ng DPWH: budget, natapos na trabaho, at report ng mamamayan.',
    approximate: ' (tantiya)',
    description: (place, budget, money, warning) => `${place}. Budget ${budget}. ${money}. Antas ng babala: ${warning}.`,
  },
};

export default { en, fil };
