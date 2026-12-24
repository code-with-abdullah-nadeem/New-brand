// A short history of looking. Every date here is real; the brand at the end is not.
// Drawings live in a 1000 by 560 box and stand on its bottom edge. c: 'i' is drawn in the colour of the eye, f: filled.
const rect = (x, y, w, h, r = 0) =>
  r
    ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}`
    : `M${x} ${y + h}V${y}H${x + w}V${y + h}`;
const circle = (x, y, r) => `M${x} ${y - r}A${r} ${r} 0 1 1 ${x - 0.01} ${y - r}`;
const palm = (x, y, s, k = 1) => [
  `M${x} ${y}C${x - 10 * s} ${y - 60 * s * k} ${x + 6 * s} ${y - 120 * s * k} ${x + 2 * s} ${y - 176 * s * k}`,
  ...[
    [-86, -20],
    [-70, -62],
    [-14, -84],
    [46, -74],
    [88, -26],
    [70, 26],
    [-66, 24],
  ].map(
    ([a, b]) =>
      `M${x + 2 * s} ${y - 176 * s * k}Q${x + a * 0.62 * s} ${y + (-176 + b * 1.25) * s * k} ${x + a * s} ${y + (-176 + b * 0.55) * s * k}`,
  ),
];
const grid = [];
const px = '0010111100011111011111110110111011110110011110011001111100000110'.split('');
for (let i = 0; i < 64; i++)
  grid.push({ d: rect(604 + (i % 8) * 34, 196 + ((i / 8) | 0) * 34, 28, 28, 0.01), f: px[i] === '1', c: 'i', p: 1 });

export const ERAS = [
  {
    year: 1021,
    name: 'A dark room',
    text: 'In Cairo, around this time, Ibn al-Haytham finishes his Book of Optics. Light goes into the eye, he shows, not out of it. Through a small hole the outside lands on a wall, upside down.',
    art: [
      ...palm(170, 560, 1.5).map(d => ({ d })),
      { d: 'M430 560V330M430 306V120H910V560' },
      { d: 'M168 296L430 318L880 470M168 560L430 318L880 168', c: 'i', w: 3 },
      ...palm(862, 172, 1.2, -1).map(d => ({ d, w: 4 })),
    ],
  },
  {
    year: 1826,
    name: 'A window',
    text: 'In France, this year or the next, Nicéphore Niépce leaves a metal plate at an upstairs window for hours, maybe days. It is the oldest camera photo that still exists.',
    art: [
      { d: 'M180 560V150H820V560' },
      { d: 'M500 560V150M180 330H820', w: 4 },
      { d: 'M190 480L300 392L372 450V410H410V482L470 430L560 502L668 372L812 496' },
      { d: 'M210 300A300 230 0 0 1 790 300', c: 'i', w: 3, dash: 1 },
      { d: circle(662, 176, 30), c: 'i', f: 1 },
      { d: 'M150 560H850', w: 10 },
    ],
  },
  {
    year: 1888,
    name: 'A button',
    text: 'George Eastman sells a box with the film already inside. A hundred photos, and then you post the whole camera back to him.',
    art: [
      { d: rect(230, 250, 540, 310, 14) },
      { d: circle(400, 405, 92) },
      { d: circle(400, 405, 54), c: 'i' },
      { d: 'M620 250V206H700V250', c: 'i' },
      { d: 'M320 250C320 200 360 196 384 214S420 250 440 222' },
      { d: 'M560 330H720M560 372H720M560 414H660', w: 4 },
    ],
  },
  {
    year: 1925,
    name: 'A pocket',
    text: 'The Leica runs cinema film through a camera the size of a hand. It goes wherever the hand goes. A roll has thirty six frames.',
    art: [
      { d: 'M250 560V420A60 60 0 0 1 310 360H690A60 60 0 0 1 750 420V560' },
      { d: 'M330 360V330H400V360M600 360V318H664V360M470 360V322H540V360' },
      { d: circle(500, 468, 74), c: 'i' },
      { d: circle(500, 468, 38) },
      { d: 'M750 440C860 440 880 300 960 300M750 520C900 520 930 380 1000 380', w: 5 },
      { d: 'M780 452L784 504M824 440L838 488M862 408L884 452M896 366L922 406M934 330L958 366', w: 4 },
    ],
  },
  {
    year: 1975,
    name: 'A cassette',
    text: 'At Kodak, Steven Sasson builds a digital camera the size of a toaster. A hundred by a hundred pixels, and 23 seconds to save one photo to tape.',
    art: [
      { d: rect(90, 210, 440, 350, 18) },
      { d: circle(200, 340, 66) },
      { d: circle(200, 340, 28), c: 'i' },
      { d: rect(300, 400, 200, 116, 10) },
      { d: circle(355, 456, 24), w: 4 },
      { d: circle(445, 456, 24), w: 4 },
      { d: 'M300 250H496M300 290H496', w: 4 },
      ...grid,
    ],
  },
  {
    year: 2000,
    name: 'A phone',
    text: 'In Japan a phone gets a camera of 110,000 pixels, and a button that sends the picture on. From here it lives on a screen.',
    art: [
      { d: 'M420 560V190A36 36 0 0 1 456 154H564A36 36 0 0 1 600 190V560' },
      { d: 'M572 154V70', w: 10 },
      { d: rect(446, 196, 128, 150, 6), c: 'i' },
      { d: circle(510, 176, 6), f: 1 },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ d: rect(450 + (i % 3) * 44, 392 + ((i / 3) | 0) * 46, 32, 26, 8), w: 4 })),
      { d: 'M470 320L502 266L524 300L540 280L560 320Z', w: 4 },
      { d: 'M660 230L740 200M672 280H760M660 330L740 360', c: 'i', w: 5 },
    ],
  },
  {
    year: 2026,
    name: 'Now',
    text: 'We hold up the phone and watch the concert on it. We looked at the screen for so long that it is where the looking went.',
    art: [
      [70, 330, 0],
      [210, 250, 1],
      [350, 356, 0],
      [630, 344, 0],
      [768, 262, 1],
      [900, 372, 0],
    ]
      .map(([x, y, i]) => ({
        d: `${rect(x, y, 84, 150, 12)}M${x + 42} ${y + 150}C${x + 40} ${y + 200} ${x + 20} 540 ${x + 26} 560M${x + 58} ${y + 150}C${x + 70} ${y + 200} ${x + 74} 520 ${x + 78} 560`,
        w: 5,
        k: i,
      }))
      .concat([
        { d: rect(452, 170, 110, 200, 14), id: 'last' },
        { d: 'M507 370C507 440 486 520 490 560M530 370C545 440 556 520 556 560', w: 5, id: 'arm' },
      ]),
  },
];
export const LEFT_OUT = ['The screen', 'The menu', 'Eleven modes', 'Filters', 'The zoom', 'Burst', 'An app', 'Updates'];
