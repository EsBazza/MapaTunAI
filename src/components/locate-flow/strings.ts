import type { SummaryLang } from '@/lib/ai-summary';
import type { ProposalRefusal } from '@/lib/location/crowd';

const en = {
  title: 'Help find this project',
  titleMove: 'Show where this project really is',
  close: 'Close',
  back: 'Back',
  next: 'Next',
  stepOf: (n: number, total: number) => `Step ${n} of ${total}`,

  // Card on the project page
  cardTitle: 'Help find this project',
  cardBody:
    'The records don’t say exactly where this is. If you can stand at the site, send your spot and a photo. When 2 verified visitors agree, the pin moves there.',
  cardButton: 'I’m at the site',
  cardVisitors: (n: number) => (n === 1 ? '1 visitor has sent a spot so far.' : `${n} visitors have sent a spot so far.`),
  wrongPin: 'Pin in the wrong place?',
  confirmedBy: (n: number, date: string) => `Location confirmed by ${n} verified visitors on ${date}.`,
  placedByVisitors: 'Pin placed by verified visitors who stood at the site.',
  seePhotos: 'See their photos',
  photosSheetTitle: 'Photos from the visitors who placed this pin',
  photosSheetEmpty: 'No photos to show.',
  photoAlt: (i: number) => `Visitor photo ${i} of the project site`,
  earlierFix: (n: number, date: string) => `Earlier pin from ${n} visitors on ${date}, later moved.`,

  // Step 1: the spot
  spotTitle: 'Stand at the project site',
  spotBody:
    'Go to the road, bridge or building itself, then check your location. We need a precise reading, within 50 m. Only the agreed spot is ever shown, never yours.',
  spotButton: 'Use my location',
  spotChecking: 'Getting a precise location… this can take a few seconds.',
  spotGood: (m: number) => `Your location is precise to about ${m} m. Good.`,
  spotRough: (m: number) =>
    `Your location is only precise to about ${m} m. Step into the open, turn on precise location, and try again.`,
  spotDenied: 'Location is blocked. Allow location for this site in your browser settings, then try again.',
  spotUnavailable: "We couldn't get your location. Check that location is on, then try again.",
  spotAgain: 'Check again',

  // Step 3: the photo
  photoTitle: 'Take a photo of the site',
  photoBody: 'Take it now, from where you stand. Location and camera details are removed before anyone sees it.',

  // Submit and result
  submit: 'Send my spot',
  submitting: 'Sending…',
  fixedTitle: 'The pin is placed. Thank you!',
  fixedBody: (n: number) =>
    `You and ${n - 1} other verified ${n - 1 === 1 ? 'visitor' : 'visitors'} stood within 150 m of each other, so the project's pin moved there. Citizen reports are now open for it.`,
  savedTitle: 'Your spot is saved. Thank you!',
  savedBody:
    'When one more verified visitor stands within 150 m of where you are, the pin moves there automatically. Share this project with someone nearby.',
  savedOutside:
    'Your spot is saved, but the visitors’ spots so far are outside the area the records give for this project, so the pin has not moved.',
  done: 'Done',
  genericError: 'Something went wrong. Please try again.',
  networkError: "We couldn't reach MAPATUNAI. Check your internet connection and try again.",
  refusals: {
    too_new: 'To keep pins honest, phones verified in the last 24 hours cannot place a pin yet. Please try again tomorrow.',
    already_proposed: 'You already sent your spot for this project. Thank you!',
    daily_limit: 'You can help place 3 projects a day. Please try again tomorrow.',
    inaccurate: 'Your location is not precise enough. Step into the open and try again.',
    outside_area: 'That spot is outside the area the records give for this project.',
    photo_reused: 'That photo was already used. Please take a new photo of the site.',
    photo_old: 'That photo was taken more than a day ago. Please take a new photo at the site.',
  } satisfies Record<ProposalRefusal, string>,
};

export type LocateFlowStrings = typeof en;

const fil: LocateFlowStrings = {
  title: 'Tumulong hanapin ang proyektong ito',
  titleMove: 'Ituro kung nasaan talaga ang proyekto',
  close: 'Isara',
  back: 'Bumalik',
  next: 'Susunod',
  stepOf: (n, total) => `Hakbang ${n} sa ${total}`,

  cardTitle: 'Tumulong hanapin ang proyektong ito',
  cardBody:
    'Hindi sinasabi ng mga record kung saan ito eksakto. Kung nasa mismong site ka, ipadala ang puwesto mo at isang litrato. Kapag nagkasundo ang 2 na-verify na bisita, doon ililipat ang pin.',
  cardButton: 'Nasa site ako',
  cardVisitors: (n) => `${n} bisita na ang nagpadala ng puwesto.`,
  wrongPin: 'Mali ang puwesto ng pin?',
  confirmedBy: (n, date) => `Kinumpirma ng ${n} na-verify na bisita ang lokasyon noong ${date}.`,
  placedByVisitors: 'Inilagay ang pin ng mga na-verify na bisitang tumayo sa site.',
  seePhotos: 'Tingnan ang mga litrato nila',
  photosSheetTitle: 'Mga litrato ng mga bisitang naglagay ng pin',
  photosSheetEmpty: 'Walang litratong maipapakita.',
  photoAlt: (i) => `Litrato ${i} ng bisita mula sa site`,
  earlierFix: (n, date) => `Naunang pin mula sa ${n} bisita noong ${date}, inilipat kalaunan.`,

  spotTitle: 'Tumayo sa mismong site ng proyekto',
  spotBody:
    'Pumunta sa mismong kalsada, tulay o gusali, saka tingnan ang lokasyon mo. Kailangan namin ng eksaktong basa, hanggang 50 m. Ang napagkasunduang puwesto lang ang ipinapakita, hindi ang sa iyo.',
  spotButton: 'Gamitin ang lokasyon ko',
  spotChecking: 'Kinukuha ang eksaktong lokasyon… ilang segundo lang.',
  spotGood: (m) => `Eksakto ang lokasyon mo hanggang mga ${m} m. Ayos.`,
  spotRough: (m) =>
    `Hanggang mga ${m} m lang ang eksakto ng lokasyon mo. Pumunta sa lugar na walang bubong, i-on ang precise location, at subukan ulit.`,
  spotDenied: 'Naka-block ang lokasyon. Payagan ang lokasyon para sa site na ito sa browser settings, saka subukan ulit.',
  spotUnavailable: 'Hindi makuha ang lokasyon mo. Tiyaking naka-on ang location, saka subukan ulit.',
  spotAgain: 'Tingnan ulit',

  photoTitle: 'Kunan ng litrato ang site',
  photoBody: 'Kunan ngayon, mula sa kinatatayuan mo. Tinatanggal ang lokasyon at detalye ng camera bago ito makita ng iba.',

  submit: 'Ipadala ang puwesto ko',
  submitting: 'Ipinapadala…',
  fixedTitle: 'Nailagay na ang pin. Salamat!',
  fixedBody: (n) =>
    `Ikaw at ${n - 1} pang na-verify na bisita ay nasa loob ng 150 m ng isa't isa, kaya doon inilipat ang pin. Bukas na ang mga report ng mamamayan para dito.`,
  savedTitle: 'Naitala ang puwesto mo. Salamat!',
  savedBody:
    'Kapag may isa pang na-verify na bisita na tumayo sa loob ng 150 m mula sa puwesto mo, kusang ililipat doon ang pin. Ibahagi ang proyektong ito sa taga-roon.',
  savedOutside:
    'Naitala ang puwesto mo, pero nasa labas ng lugar na nakasaad sa record ang mga puwesto ng mga bisita, kaya hindi pa inilipat ang pin.',
  done: 'Tapos na',
  genericError: 'May nangyaring mali. Pakisubukan ulit.',
  networkError: 'Hindi maabot ang MAPATUNAI. Tingnan ang internet mo at subukan ulit.',
  refusals: {
    too_new: 'Para manatiling tapat ang mga pin, hindi pa puwedeng maglagay ng pin ang mga numerong na-verify sa loob ng 24 oras. Subukan ulit bukas.',
    already_proposed: 'Naipadala mo na ang puwesto mo para sa proyektong ito. Salamat!',
    daily_limit: 'Hanggang 3 proyekto lang bawat araw. Subukan ulit bukas.',
    inaccurate: 'Hindi sapat ang eksakto ng lokasyon mo. Pumunta sa lugar na walang bubong at subukan ulit.',
    outside_area: 'Nasa labas ang puwestong iyan ng lugar na nakasaad sa record para sa proyektong ito.',
    photo_reused: 'Nagamit na ang litratong iyan. Kumuha ng bagong litrato ng site.',
    photo_old: 'Mahigit isang araw na ang litratong iyan. Kumuha ng bagong litrato sa site.',
  },
};

export const LOCATE_FLOW_STRINGS: Record<SummaryLang, LocateFlowStrings> = { en, fil };
