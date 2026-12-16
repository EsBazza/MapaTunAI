// The step-by-step guides: one tour of the home page that carries on on the map,
// and one for project pages. Plain words for first-time visitors: say what to tap and what happens.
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
  toMap: 'Continue to the map',
  home: [
    {
      title: 'What this site is for',
      body: 'MapaTunAI puts every DPWH public works contract on a map. When a record looks wrong, such as a deadline that has passed with no work done, you see a warning sign. This short tour shows the home page, then the map.',
    },
    {
      title: 'Find a project',
      body: 'Tap Search to look up your town, a road or bridge, or a contract number.',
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
      title: 'In the news',
      body: 'News reports about suspected anomalies, with the projects they name. Tap a project to check its record yourself.',
    },
    {
      title: 'Map of the Philippines',
      body: 'Each column or dot is a province. Red means more warning signs. Tap one to open it on the map.',
    },
    {
      title: 'Now, the map',
      body: 'Every project is a dot on the map. Tap "Continue to the map" and the tour carries on there. To see it again, use "How to use this page" on the home page.',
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
      body: 'Orange: late or not started. Green: no warning signs in the record. Grey: completed. Tap here any time to see what every colour means.',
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
  project: [
    {
      title: 'One project, three ways to check it',
      body: 'This page is one DPWH contract: what the official record says, what satellite photos show, and what people nearby report.',
    },
    {
      title: 'Money and work',
      body: 'How much the contract is worth and how much of the work DPWH says is done.',
    },
    {
      title: 'Warning signs',
      body: 'Things in the record that don’t add up, such as a deadline that has passed with no work done. A warning sign is a reason to look closer, not proof of wrongdoing.',
    },
    {
      title: 'Timeline',
      body: 'When the work started, when it should finish, and where it is today.',
    },
    {
      title: 'In the news',
      body: 'News reports that name this project, its contractor or its province. Tap a headline to read the full report.',
    },
    {
      title: 'Photos from above',
      body: 'Satellite photos from before the work started and from the latest year. If it was built, you should see the change.',
    },
    {
      title: 'Ask about this project',
      body: 'Ask a question in plain words, such as “Is this late?”. The answer comes from the official record.',
    },
    {
      title: 'Report what you see',
      body: 'Live or work nearby? Send a photo and say what is really there. Your report is added to this page.',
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
  toMap: 'Ituloy sa mapa',
  home: [
    {
      title: 'Para saan ang site na ito',
      body: 'Nasa mapa ng MapaTunAI ang bawat kontrata ng DPWH para sa public works. Kapag mukhang mali ang record, gaya ng lampas na ang deadline pero wala pang natapos na trabaho, may makikita kang babala. Ipapakita ng maikling gabay na ito ang home page, saka ang mapa.',
    },
    {
      title: 'Maghanap ng proyekto',
      body: 'Pindutin ang Hanapin para hanapin ang bayan mo, isang kalsada o tulay, o numero ng kontrata.',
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
      title: 'Nasa balita',
      body: 'Mga ulat ng balita tungkol sa mga pinaghihinalaang anomalya, kasama ang mga proyektong binanggit nila. Pindutin ang isang proyekto para ikaw mismo ang sumuri sa record nito.',
    },
    {
      title: 'Mapa ng Pilipinas',
      body: 'Bawat haligi o tuldok ay isang probinsiya. Ang pula ay mas maraming babala. Pindutin ang isa para buksan ito sa mapa.',
    },
    {
      title: 'Ngayon, ang mapa',
      body: 'Bawat proyekto ay tuldok sa mapa. Pindutin ang "Ituloy sa mapa" at doon magpapatuloy ang gabay. Para makita ulit ito, gamitin ang "Paano gamitin ang pahinang ito" sa home page.',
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
      body: 'Kahel: huli o hindi nasimulan. Berde: walang babala sa record. Kulay-abo: tapos na. Pindutin ito anumang oras para makita ang ibig sabihin ng bawat kulay.',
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
  project: [
    {
      title: 'Isang proyekto, tatlong paraan para suriin',
      body: 'Isang kontrata ng DPWH ang pahinang ito: ang sinasabi ng opisyal na record, ang makikita sa satellite photo, at ang ulat ng mga taong nakatira sa malapit.',
    },
    {
      title: 'Pera at trabaho',
      body: 'Magkano ang halaga ng kontrata at gaano karami sa trabaho ang sinasabi ng DPWH na tapos na.',
    },
    {
      title: 'Mga babala',
      body: 'Mga bagay sa record na hindi tugma, gaya ng lampas na ang deadline pero wala pang natapos na trabaho. Dahilan ang babala para suriin nang mabuti, hindi patunay na may mali.',
    },
    {
      title: 'Iskedyul',
      body: 'Kailan nagsimula ang trabaho, kailan dapat matapos, at nasaan na ito ngayon.',
    },
    {
      title: 'Nasa balita',
      body: 'Mga ulat ng balita na bumanggit sa proyektong ito, sa kontratista nito o sa probinsiya nito. Pindutin ang headline para basahin ang buong ulat.',
    },
    {
      title: 'Mga litrato mula sa itaas',
      body: 'Satellite photo bago nagsimula ang trabaho at mula sa pinakabagong taon. Kung naitayo ito, dapat makita mo ang pagbabago.',
    },
    {
      title: 'Magtanong tungkol sa proyektong ito',
      body: 'Magtanong sa simpleng salita, gaya ng “Huli na ba ito?”. Galing sa opisyal na record ang sagot.',
    },
    {
      title: 'I-report ang nakikita mo',
      body: 'Nakatira o nagtatrabaho ka ba sa malapit? Magpadala ng litrato at sabihin kung ano talaga ang nandoon. Idaragdag sa pahinang ito ang ulat mo.',
    },
  ],
};

const dictionary = { en, fil };
export default dictionary;
