// Every question on the help page. k: other words people use for the same thing, only used by the search.
export const HELP = [
  {
    name: 'Using it',
    items: [
      {
        id: 'screen',
        q: 'Where is the screen?',
        a: 'There is none. You look through the lens itself, at the actual scene, at its actual size.',
        k: 'display lcd viewfinder monitor menu',
      },
      {
        id: 'focus',
        q: 'How does it know where to focus?',
        a: 'A small sensor in the eyepiece reads where you are looking. There is a focus ring too, if you like doing it yourself.',
        k: 'autofocus af sharp blurry blur manual ring',
      },
      { id: 'zoom', q: 'Can I zoom?', a: 'Yes. Walk.', k: 'closer telephoto wide far away' },
      {
        id: 'glasses',
        q: 'I wear glasses. Does it work?',
        a: 'Keep them on. The eyepiece leaves room for them and its rim is soft, so nothing scratches.',
        k: 'spectacles eyesight lenses contact eyepiece',
      },
      {
        id: 'video',
        q: 'Does it film?',
        a: 'No. It takes one picture at a time, and so do you.',
        k: 'video movie record clip sound microphone',
      },
    ],
  },
  {
    name: 'Your photos',
    items: [
      {
        id: 'sure',
        q: 'How do I know the photo came out?',
        a: 'You find out at 7 tomorrow morning. Focus and exposure follow your eye, so most of them will.',
        k: 'check preview playback exposure see',
      },
      {
        id: 'sooner',
        q: 'Can I get the photos sooner?',
        a: 'No. That is the one setting we left out.',
        k: 'wait early tomorrow morning seven faster now',
      },
      {
        id: 'limit',
        q: 'Why only 36 a day?',
        a: 'So that you look first. It is the length of a roll of film, and it is still a lot.',
        k: 'limit thirty six frames more shots number film roll',
      },
      {
        id: 'delete',
        q: 'Can I delete one?',
        a: 'Once it has arrived, yes. You will do it less often than you think.',
        k: 'remove erase trash bin',
      },
    ],
  },
  {
    name: 'The camera',
    items: [
      {
        id: 'battery',
        q: 'How long does the battery last?',
        a: 'Eleven days on one charge. Nothing glows, so nothing drains it. The cable in the box fills it in an hour.',
        k: 'charge charger charging power cable usb batteries',
      },
      {
        id: 'rain',
        q: 'What about rain?',
        a: 'Rain is fine. It is rated IP67, so a metre of water for half an hour is fine too. Rinse off salt and sand afterwards.',
        k: 'water waterproof wet snow beach sand swim sea wash dust weather',
      },
      {
        id: 'dropped',
        q: 'I dropped it.',
        a: 'The aluminium will have a story to tell and the rest will probably be fine. If a ring turns rough, stop turning it and send it in.',
        k: 'drop broken fall repair crack damage scratch fix warranty',
      },
      {
        id: 'filters',
        q: 'Which filters fit?',
        a: 'Anything with a 62 mm thread. It has eleven blades of its own, so try those first.',
        k: 'filter thread 62 mm hood lens cap accessories',
      },
    ],
  },
  {
    name: 'Getting one',
    items: [
      {
        id: 'price',
        q: 'What does it cost?',
        a: '612 dollars, in any finish. Nothing is due when you reserve.',
        k: 'price money pay payment dollars expensive buy discount cheap',
      },
      {
        id: 'when',
        q: 'When does it ship?',
        a: 'The first batch leaves in March, in the order people reserved.',
        k: 'shipping delivery deliver arrive wait march date',
      },
      {
        id: 'name',
        q: 'Can I put my name on it?',
        a: 'Up to 14 letters, engraved on the barrel, opposite ours. It costs nothing.',
        k: 'engrave engraving personal letters custom gift',
        to: ['/reserve', 'Put your name on it'],
      },
      {
        id: 'real',
        q: 'Is ØYE a real company?',
        a: 'No. It is an imaginary brand, made to see how far a website can go. Every photo, part and beam of light here was built in code, and nothing is for sale.',
        k: 'fake fictional imaginary exist brand oye scam legit',
      },
      {
        id: 'privacy',
        q: 'What do you know about me?',
        a: 'Nothing. A few settings stay in your own browser, and you can wipe them with one button.',
        k: 'privacy data tracking cookies personal information account',
        to: ['/privacy', 'See the list'],
      },
    ],
  },
];
export const CARE = [
  ['Rain', 'Fine', 'Up to a metre deep, for half an hour.'],
  ['Sand', 'Rinse it', 'Under the tap, turning the ring all the way round once.'],
  ['Fingerprints', 'A T shirt', 'Breathe on the glass first. Cotton is best.'],
  ['Winter', 'Inside pocket', 'Cold makes the battery sleepy. You make it warm again.'],
  ['A drawer', 'Please don’t', 'It cannot see anything in there.'],
];
export const HINTS = ['battery', 'rain', 'zoom', 'price'];
