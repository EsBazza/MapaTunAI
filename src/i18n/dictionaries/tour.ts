// The step-by-step guides on the home page and the map.
// Plain words for first-time visitors: say what to tap and what happens.
const en = {
  helpButton: 'How to use this page',
  helpShort: 'How to use',
  invite: {
    title: 'New here?',
    body: (n: number) => `We can show you how this page works in ${n} short steps.`,
    start: 'Show me how',
    later: 'Not now',
  },
  next: 'Next',
  back: 'Back',
  done: 'Done',
  close: 'Close the guide',
  stepOf: (i: number, n: number) => `Step ${i} of ${n}`,
  home: [
    {
      title: 'Find a project',
      body: 'Type the name of your town, a road or bridge, or a contract number. Then tap Search.',
    },
    {
      title: 'Projects near you',
      body: 'Tap here to see projects around where you are. Your phone will ask if it can use your location.',
    },
    {
      title: 'Filipino or English',
      body: 'Tap here to read the whole site in Filipino. Tap it again to go back to English.',
    },
    {
      title: 'The numbers',
      body: 'How many contracts DPWH lists, how much they cost, and how many have a warning sign, such as no work done yet.',
    },
    {
      title: 'Map of the Philippines',
      body: 'Each column or dot is a province. Red means more warning signs. Tap one to open it on the map.',
    },
    {
      title: 'Open the full map',
      body: 'See every project as a dot on the map. You can open this guide again with the "How to use this page" button.',
    },
  ],
  map: [
    {
      title: 'Search the map',
      body: 'Type a town or a project name, then tap a result. The map moves there.',
    },
    {
      title: 'Projects near you',
      body: 'Shows the projects around where you are. Your phone will ask if it can use your location.',
    },
    {
      title: 'Choose an area',
      body: 'Pick a region, province, city or barangay. The map zooms in and lists the projects there.',
      bodyPhone: 'Tap here to pick a region, province, city or barangay, or to switch to satellite photos.',
    },
    {
      title: 'The dots',
      body: 'Each dot is a project. A circle with a number is a group of projects: tap it to zoom in. Tap a dot to see the project.',
    },
    {
      title: 'What the colours mean',
      body: 'Orange: late or not started. Green: no warning signs in the record. Grey: completed. Tap here any time for the full guide.',
    },
    {
      title: 'Map or satellite',
      body: 'Switch to Satellite to see real photos of the ground from above.',
    },
    {
      title: 'Only the projects with a problem',
      body: 'Tap "Only warning signs" to hide every project whose record looks fine. Tap "All projects" to see them all again.',
    },
  ],
};

export type TourDict = typeof en;

const fil: TourDict = {
  helpButton: 'Paano gamitin ang pahinang ito',
  helpShort: 'Paano gamitin',
  invite: {
    title: 'Bago ka rito?',
    body: (n) => `Ipapakita namin kung paano gamitin ang pahinang ito sa ${n} maikling hakbang.`,
    start: 'Ipakita',
    later: 'Mamaya na',
  },
  next: 'Susunod',
  back: 'Bumalik',
  done: 'Tapos na',
  close: 'Isara ang gabay',
  stepOf: (i, n) => `Hakbang ${i} sa ${n}`,
  home: [
    {
      title: 'Maghanap ng proyekto',
      body: 'I-type ang pangalan ng bayan mo, isang kalsada o tulay, o numero ng kontrata. Saka pindutin ang Hanapin.',
    },
    {
      title: 'Mga proyektong malapit sa iyo',
      body: 'Pindutin ito para makita ang mga proyekto sa paligid mo. Itatanong ng telepono mo kung puwedeng gamitin ang lokasyon mo.',
    },
    {
      title: 'Filipino o English',
      body: 'Pindutin ito para basahin ang buong site sa English. Pindutin ulit para bumalik sa Filipino.',
    },
    {
      title: 'Ang mga numero',
      body: 'Ilan ang kontratang nakalista sa DPWH, magkano ang halaga nila, at ilan ang may babala, gaya ng wala pang natapos na trabaho.',
    },
    {
      title: 'Mapa ng Pilipinas',
      body: 'Bawat haligi o tuldok ay isang probinsiya. Ang pula ay mas maraming babala. Pindutin ang isa para buksan ito sa mapa.',
    },
    {
      title: 'Buksan ang buong mapa',
      body: 'Makikita ang bawat proyekto bilang tuldok sa mapa. Mabubuksan mo ulit ang gabay na ito gamit ang button na "Paano gamitin ang pahinang ito".',
    },
  ],
  map: [
    {
      title: 'Maghanap sa mapa',
      body: 'I-type ang bayan o pangalan ng proyekto, saka pindutin ang isang resulta. Lilipat doon ang mapa.',
    },
    {
      title: 'Mga proyektong malapit sa iyo',
      body: 'Ipinapakita ang mga proyekto sa paligid mo. Itatanong ng telepono mo kung puwedeng gamitin ang lokasyon mo.',
    },
    {
      title: 'Pumili ng lugar',
      body: 'Pumili ng rehiyon, probinsiya, lungsod o barangay. Lalapit ang mapa at ililista ang mga proyekto roon.',
      bodyPhone: 'Pindutin ito para pumili ng rehiyon, probinsiya, lungsod o barangay, o para lumipat sa satellite photo.',
    },
    {
      title: 'Ang mga tuldok',
      body: 'Bawat tuldok ay isang proyekto. Ang bilog na may numero ay grupo ng mga proyekto: pindutin ito para lumapit. Pindutin ang tuldok para makita ang proyekto.',
    },
    {
      title: 'Ang ibig sabihin ng mga kulay',
      body: 'Kahel: huli o hindi nasimulan. Berde: walang babala sa record. Kulay-abo: tapos na. Pindutin ito anumang oras para sa buong gabay.',
    },
    {
      title: 'Mapa o satellite',
      body: 'Lumipat sa Satellite para makita ang totoong litrato ng lupa mula sa itaas.',
    },
    {
      title: 'Ang mga proyektong may problema lang',
      body: 'Pindutin ang "May babala lang" para itago ang mga proyektong maayos ang record. Pindutin ang "Lahat ng proyekto" para makita ulit ang lahat.',
    },
  ],
};

const dictionary = { en, fil };
export default dictionary;
