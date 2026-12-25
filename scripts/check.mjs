// Runs after every build, here and on Vercel. If anything below fails, nothing is deployed.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const DIST = 'dist',
  problems = [],
  note = [],
  bad = (file, text) => problems.push(`${file}: ${text}`);
const walk = dir =>
  readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
if (!existsSync(DIST)) {
  console.error('No dist folder. Run "npm run build" first.');
  process.exit(1);
}
const files = walk(DIST).map(f => relative(DIST, f).replaceAll('\\', '/')),
  have = new Set(files),
  read = f => readFileSync(join(DIST, f), 'utf8'),
  pages = files.filter(f => f.endsWith('.html'));
const all = (text, from, to) => {
  const out = [];
  let i = 0;
  for (;;) {
    const a = text.indexOf(from, i);
    if (a < 0) return out;
    const b = text.indexOf(to, a + from.length);
    if (b < 0) return out;
    out.push(text.slice(a, b + to.length));
    i = b + to.length;
  }
};
const attr = (tag, name) => {
  const a = tag.indexOf(` ${name}="`);
  return a < 0 ? null : tag.slice(a + name.length + 3, tag.indexOf('"', a + name.length + 3));
};

/* pages: one title, one h1, a description, no inline script, alt text, and links that lead somewhere */
const titles = new Map(),
  WANT = ['index', 'camera', 'try', 'photos', 'story', 'help', 'reserve', 'privacy', 'terms', '404'];
for (const w of WANT) if (!have.has(`${w}.html`)) bad(`${w}.html`, 'is missing');
for (const p of pages) {
  const t = read(p),
    title = all(t, '<title>', '</title>')[0];
  if (!title) bad(p, 'has no title');
  else if (titles.has(title)) bad(p, `shares its title with ${titles.get(title)}`);
  else titles.set(title, p);
  if (all(t, '<h1', '</h1>').length !== 1) bad(p, 'needs exactly one h1');
  if (!t.includes('name="description"')) bad(p, 'has no description');
  if (!t.includes('<html lang="en"')) bad(p, 'has no language');
  for (const s of all(t, '<script', '>')) {
    if (s.includes('application/ld+json')) continue;
    if (attr(s, 'src') === null) bad(p, 'has an inline script, which the content policy blocks');
  }
  for (const e of [' onclick=', ' onload=', ' onerror=', 'javascript:']) if (t.includes(e)) bad(p, `contains ${e.trim()}`);
  if (t.includes('<style')) bad(p, 'has an inline style sheet');
  for (const i of all(t, '<img', '>')) if (!i.includes(' alt')) bad(p, `image without alt: ${i.slice(0, 80)}`);
  const ids = new Set(all(t, ' id="', '"').map(s => s.slice(5, -1)));
  for (const tag of ['<a ', '<link ', '<script ', '<img ', '<meta '])
    for (const s of all(t, tag, '>')) {
      const u = attr(s, 'href') ?? attr(s, 'src');
      if (!u) continue;
      if (u.startsWith('http')) {
        if (tag !== '<a ' && !s.includes('rel="canonical"')) bad(p, `loads from another site: ${u}`);
        if (u.startsWith('http://') && !u.startsWith('http://localhost')) bad(p, `link without https: ${u}`);
        continue;
      }
      const [path, hash] = u.split('#'),
        clean = path.split('?')[0];
      if (!path) {
        if (hash && !ids.has(hash)) bad(p, `no #${hash} on this page`);
        continue;
      }
      const f = clean === '/' ? 'index.html' : clean.slice(1),
        hit = have.has(f) ? f : have.has(`${f}.html`) ? `${f}.html` : null;
      if (!hit) {
        bad(p, `broken link ${u}`);
        continue;
      }
      if (hash && !read(hit).includes(` id="${hash}"`)) bad(p, `no #${hash} on ${hit}`);
    }
}

// on a real deployment the pages should know their own address, or search engines get no canonical link
if (process.env.CI && !read('index.html').includes('rel="canonical"'))
  console.warn('Note: no public address. Turn on system environment variables in Vercel, or set SITE_URL.');

/* nothing that looks like a key, in the site or in the source */
const SECRET = [
  /AKIA[0-9A-Z]{16}/,
  /gh[pousr]_[A-Za-z0-9]{36}/,
  /sk[-_](?:live|test|ant|proj)[-_][A-Za-z0-9_-]{16}/,
  /-----BEGIN [A-Z ]{0,20}PRIVATE KEY-----/,
  /xox[abprs]-[A-Za-z0-9-]{10}/,
  /AIza[0-9A-Za-z_-]{35}/,
  /eyJ[A-Za-z0-9_-]{20,200}\.eyJ[A-Za-z0-9_-]{20,400}\./,
];
const text = new Set(['.html', '.js', '.mjs', '.css', '.json', '.txt', '.xml', '.svg', '.astro', '.md', '.ts']),
  source = ['src', 'public', 'scripts']
    .flatMap(d => (existsSync(d) ? walk(d) : []))
    .concat(['package.json', 'astro.config.mjs', 'vercel.json', 'README.md'].filter(existsSync));
for (const f of [...files.map(f => join(DIST, f)), ...source]) {
  if (!text.has(extname(f))) continue;
  const t = readFileSync(f, 'utf8');
  for (const r of SECRET) if (r.test(t)) bad(f, 'contains something that looks like a secret');
}
for (const f of files) if (f.endsWith('.map') || f.startsWith('.env')) bad(f, 'should not be public');

/* the headers that keep the site shut */
const conf = JSON.parse(readFileSync('vercel.json', 'utf8')),
  head = Object.fromEntries(conf.headers.find(h => h.source === '/(.*)').headers.map(h => [h.key.toLowerCase(), h.value])),
  csp = head['content-security-policy'] || '';
for (const k of [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
])
  if (!head[k]) bad('vercel.json', `has no ${k}`);
for (const d of ["default-src 'none'", "script-src 'self';", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"])
  if (!csp.includes(d)) bad('vercel.json', `content policy lacks ${d}`);
if (/script-src[^;]*unsafe/.test(csp)) bad('vercel.json', 'content policy allows unsafe scripts');

// leaning the phone moves the eye, which needs these two for our own pages; everything else stays shut
const allow = head['permissions-policy'] || '';
for (const f of ['accelerometer', 'gyroscope'])
  if (!allow.includes(`${f}=(self)`)) bad('vercel.json', `blocks the ${f}, so tilting does nothing`);
for (const f of ['camera', 'microphone', 'geolocation', 'payment'])
  if (!allow.includes(`${f}=()`)) bad('vercel.json', `leaves ${f} open`);

/* what a visitor downloads */
const size = f => statSync(join(DIST, f)).size,
  js = files.filter(f => f.endsWith('.js')).reduce((n, f) => n + size(f), 0),
  img = files.filter(f => f.endsWith('.webp'));
for (const f of img) if (size(f) > 900_000) bad(f, `is ${Math.round(size(f) / 1024)} kB`);
note.push(
  `${pages.length} pages`,
  `${Math.round(js / 1024)} kB of script in all`,
  `${img.length} pictures, ${(img.reduce((n, f) => n + size(f), 0) / 1048576).toFixed(1)} MB`,
);

if (problems.length) {
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.map(p => `  ${p}`).join('\n')}\n`);
  process.exit(1);
}
console.log(`Checked: ${note.join(', ')}. Links, headers, content policy and secrets are fine.`);
