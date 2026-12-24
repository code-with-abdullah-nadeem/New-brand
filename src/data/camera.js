// at: a point on the rim of the part, in the part's own space, where its label line starts. row: how far down the picture the label sits
export const PARTS = [
  { id: 'bezel', row: 0.19, name: 'Front ring', at: [0, 3.1, 0], text: 'Takes a 62 mm filter, if you must.' },
  {
    id: 'front',
    row: 0.27,
    name: 'Front glass',
    at: [0, 2.0, 0],
    text: 'The first thing light meets. 34 mm of it is wide open.',
  },
  { id: 'iris', row: 0.19, name: 'Iris', at: [0, 2.6, 0], text: 'Eleven blades. F/22 in the snow, f/0.95 by candle.' },
  {
    id: 'focus',
    row: 0.27,
    name: 'Focus ring',
    at: [0, 3.2, 0],
    text: 'Follows your eye. Or your hand, if you like doing it yourself.',
  },
  {
    id: 'mirror',
    row: 0.74,
    name: 'Half mirror',
    at: [0, -1.5, 0],
    text: 'One third of the light goes up to the sensor. Two thirds go on to you.',
  },
  {
    id: 'sensor',
    row: 0.19,
    name: 'Sensor',
    at: [0, 0, 0],
    text: 'Lies on its back above the mirror and sees everything upside down.',
  },
  {
    id: 'battery',
    row: 0.27,
    name: 'Battery',
    at: [0, 2.7, 0],
    text: 'Bent around the light, so it is never in the way. Eleven days.',
  },
  { id: 'eyepiece', row: 0.19, name: 'Eyepiece', at: [0, 3.1, 0], text: 'Put your eye here. That is the whole interface.' },
];
export const SPECS = [
  ['Weight', '214 g', 'About as heavy as the phone in your other hand.'],
  ['Size', '62 × 71 mm', 'Smaller than an orange. There is a real size one further down.'],
  ['Glass', '32 mm f/0.95', 'Close to how wide you see when you are paying attention.'],
  ['Iris', '11 blades', 'From f/22 to f/0.95, with a click at every stop.'],
  ['Shutter', '1/32,000', 'Of a second. Ten thousand times faster than a blink.'],
  ['Frames', '36 a day', 'The length of a roll of film. The count starts again at 7 in the morning.'],
  ['Viewfinder', 'The world', 'Through the glass, at life size, with no delay at all.'],
  ['Battery', '11 days', 'Nothing glows, so nothing drains.'],
  ['Weather', 'IP67', 'A metre of water for half an hour. Rain is fine.'],
  ['Screen', 'None', 'That is the point.'],
];
export const BOX = ['The camera', 'A cap', 'A wrist cord', 'A cable'];
