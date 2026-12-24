export const BRAND = 'ØYE';
export const PAGES = [
  { href: '/camera', label: 'Camera', img: 'macro', line: 'Hold it, turn the ring, take it apart.' },
  { href: '/try', label: 'Try it', img: 'breakfast', line: 'Look through it. Thirty six frames are yours.' },
  { href: '/photos', label: 'Photos', img: 'umbrella', line: 'Twelve pictures on the light table.' },
  { href: '/story', label: 'Story', img: 'sea', line: 'A short history of looking.' },
  { href: '/help', label: 'Help', img: 'rain', line: 'Questions, and the whole manual.' },
  { href: '/reserve', label: 'Reserve', img: 'tunnel', line: 'Pick a finish, put your name on it.' },
];
export const next = href => PAGES[(PAGES.findIndex(p => p.href === href) + 1) % PAGES.length];
