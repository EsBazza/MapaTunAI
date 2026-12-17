// /data
const en = {
  metaTitle: 'About the data · MapaTunAI',
  metaDescription: 'Where the figures on MapaTunAI come from, when they were last updated, and what DPWH’s public records leave out.',
  title: 'About the data',
  body: 'Where the figures on this site come from, when they were last updated, and what DPWH’s public records leave out.',
  under1: 'Under 1%',
  over99: 'Over 99%',
  results: { SUCCEEDED: 'Completed', FAILED: 'Failed', RUNNING: 'Running' },
  firstImport: ' (first import)',
  stats: {
    projects: 'Projects',
    dpwhLists: (n: string) => `DPWH lists ${n}`,
    lastImport: 'Last import',
    notYetRun: 'Not yet run',
    updated: 'Updates',
    paused: 'Paused',
    pausedNote: 'Figures are as of the last import',
  },
  gaps: {
    payment: { what: 'Amount paid so far', unit: 'projects', effect: 'Project pages say “Not published” and don’t compare money with progress.' },
    target: {
      what: 'Target completion date, for work still going on',
      unit: 'on-going projects',
      effect: 'We can’t tell whether on-going work is late, so we don’t flag it as late.',
    },
    bidding: { what: 'Bidding results', unit: 'projects', effect: 'Warning signs about bidding wait until this is published.' },
    location: {
      what: 'Exact location',
      unit: 'projects',
      effect: 'The rest are placed by their district office or by place names in the title, and marked approximate.',
    },
  },
  sourceTitle: 'Where it comes from',
  sourceBefore: 'Every project comes from the public project list on DPWH’s',
  sourceLink: 'Transparency Portal',
  sourceAfter:
    '. Each import downloads the whole list and records what changed: new projects, progress, status, budget and dates. Projects DPWH later removes from the list stay here, marked as no longer listed. Automatic updates are paused for now, so the figures are as of the last import shown above.',
  reports: 'Citizen reports come from people who confirmed their email address with a code. They are their own accounts.',
  gapsTitle: 'What the records leave out',
  gapsBody: 'DPWH’s public list is missing some details. Where a detail is missing, we say so instead of guessing.',
  ofUnit: (unit: string) => ` of ${unit}`,
  nOf: (have: string, of: string) => `${have} of ${of}`,
  importsTitle: 'Recent imports',
  noImports: 'No import is recorded here yet. The figures on this site come from an earlier one-time import.',
  cols: { started: 'Started', result: 'Result', new: 'New', changed: 'Changed', missing: 'No longer listed' },
  disclaimer: 'A missing detail in a record is not by itself a sign of wrongdoing.',
};

export type DataDict = typeof en;

const fil: DataDict = {
  metaTitle: 'Tungkol sa datos · MapaTunAI',
  metaDescription: 'Saan galing ang mga numero sa MapaTunAI, kailan huling na-update, at ano ang wala sa pampublikong record ng DPWH.',
  title: 'Tungkol sa datos',
  body: 'Saan galing ang mga numero sa site na ito, kailan huling na-update, at ano ang wala sa pampublikong record ng DPWH.',
  under1: 'Wala pang 1%',
  over99: 'Higit 99%',
  results: { SUCCEEDED: 'Tapos', FAILED: 'Pumalya', RUNNING: 'Tumatakbo' },
  firstImport: ' (unang import)',
  stats: {
    projects: 'Proyekto',
    dpwhLists: (n) => `${n} ang nakalista sa DPWH`,
    lastImport: 'Huling import',
    notYetRun: 'Hindi pa tumatakbo',
    updated: 'Mga update',
    paused: 'Nakahinto',
    pausedNote: 'Ayon sa huling import ang mga numero',
  },
  gaps: {
    payment: { what: 'Halagang naibayad na', unit: 'proyekto', effect: 'Sinasabi ng pahina ng proyekto na “Hindi nailathala” at hindi nito ikinukumpara ang pera sa progreso.' },
    target: {
      what: 'Target na petsa ng pagtatapos, para sa ginagawa pa',
      unit: 'ginagawang proyekto',
      effect: 'Hindi namin masabi kung huli na ang ginagawang trabaho, kaya hindi namin ito minamarkahang huli.',
    },
    bidding: { what: 'Resulta ng bidding', unit: 'proyekto', effect: 'Maghihintay ang mga babala tungkol sa bidding hanggang mailathala ito.' },
    location: {
      what: 'Eksaktong lokasyon',
      unit: 'proyekto',
      effect: 'Ang iba ay inilalagay ayon sa district office nila o sa mga pangalan ng lugar sa titulo, at minamarkahang tantiya.',
    },
  },
  sourceTitle: 'Saan ito galing',
  sourceBefore: 'Galing ang bawat proyekto sa pampublikong listahan ng proyekto sa',
  sourceLink: 'Transparency Portal ng DPWH',
  sourceAfter:
    '. Sa bawat import, dina-download namin ang buong listahan at itinatala ang nagbago: mga bagong proyekto, progreso, status, budget at petsa. Ang mga proyektong tinanggal kalaunan ng DPWH sa listahan ay nananatili rito, na may markang hindi na nakalista. Nakahinto muna ang awtomatikong pag-update, kaya ayon sa huling import sa itaas ang mga numero.',
  reports: 'Galing ang mga report ng mamamayan sa mga taong nagkumpirma ng email nila gamit ang code. Sarili nilang salaysay ang mga ito.',
  gapsTitle: 'Ang wala sa mga record',
  gapsBody: 'May mga detalyeng wala sa pampublikong listahan ng DPWH. Kapag may kulang na detalye, sinasabi namin ito sa halip na manghula.',
  ofUnit: (unit) => ` ng ${unit}`,
  nOf: (have, of) => `${have} sa ${of}`,
  importsTitle: 'Mga kamakailang import',
  noImports: 'Wala pang naitalang import dito. Galing ang mga numero sa site na ito sa naunang isang beses na import.',
  cols: { started: 'Nagsimula', result: 'Resulta', new: 'Bago', changed: 'Nagbago', missing: 'Hindi na nakalista' },
  disclaimer: 'Ang kulang na detalye sa record ay hindi, sa sarili nito, tanda ng katiwalian.',
};

const dictionary = { en, fil };
export default dictionary;
