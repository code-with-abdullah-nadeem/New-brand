# ØYE

A camera that is only a lens. The brand is imaginary, the website is not.

Ten static pages, one typeface (Bebas Neue), one idea: opening the aperture turns the page from dark to light.

| Page | What happens there |
| --- | --- |
| `/` | The scroll story: an eye becomes a lens, comes apart, lets the light in. Tilt your phone and the eye follows. Pull past the end and it starts again |
| `/camera` | Hold it, turn it, take it apart, see it at its real size on your own screen |
| `/try` | Look through it. 36 frames a day, and you see them tomorrow at 7 |
| `/photos` | Twelve photos on a light table with a loupe. Open one and move the focus |
| `/story` | A thousand years of looking, drawn with one line |
| `/help` | Type one word and the right answer comes into focus. The manual is three things you do |
| `/reserve` | Your name is engraved letter by letter, then the camera has its picture taken |
| `/privacy` | Shows what your browser keeps for this site, with a button that wipes it |
| `/terms`, `404` | Even the missing page has something to do |

## Run it

Needs Node 22.12 or newer.

```bash
npm ci
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm test         # checks the build: links, titles, headers, content policy, secrets
```

Vercel runs `npm run build && npm test`, so a build that fails a check is never deployed.

Your own photos on `/photos` appear at 7 the next morning. To see them at once, open `/photos?morning`.

## How it is put together

- **Astro** writes one plain HTML file per page. There is no server and no database.
- **GSAP** (ScrollTrigger, SplitText, DrawSVG, Flip, Observer, Physics2D, CustomEase, CustomBounce) moves things.
- **Three.js** draws the lens, the eye and the refocusable photos. **Lenis** smooths the scroll.
- `src/gl` draws, `src/scripts` decides, `src/data` holds the words and numbers, `src/styles` has one file per page.
- Every page is written as a complete still version first. `src/scripts/boot.js` switches to the moving one before the first paint, and only if the browser has real 3D and the visitor has not asked for less motion. If anything fails later, the still page comes back.
- When a device is too slow, the 3D gives up pixels before it gives up smoothness (`steady` in `core.js`).
- **Motion is the visitor's choice.** Next to "Look through it", in the bar and in the menu there is a switch between the moving and the still version. It is remembered on every page. `/?still` links straight to the still version. `/try` always runs, because nothing there moves unless you move it.
- **The length of the story** is `--h` at the top of `home.css`, in hundredths of a screen per scene. The timeline in `home.js` is written in fractions of a scene, so it stretches with it.
- **The light** is in `src/gl/light.js`. The scroll says how far it has come (`ray.p`), how strong it is (`ray.g`) and whether it is noon or dusk (`ray.sun`); the blades, the glass and the mirror answer to it.
- **The loop** is `goRound` in `home.js`. The page does end, so the footer can be reached. Only a new pull past the end wakes the eye again.
- **Tilt** is `tilt.js`. Android starts by itself, an iPhone has to be asked, and only after a tap on the eye. It needs `accelerometer=(self), gyroscope=(self)` in `vercel.json`; `npm test` fails without them.

## Make it yours

- Words: `src/data/*.js` and the pages. Colours and sizes: the first lines of `src/styles/base.css`.
- Photos: `src/assets/img/name.webp` plus `name_d.webp`, a grey depth map (white is near). List it in `src/data/photos.js`.
- The reserve form sends nothing. To take real orders, add an endpoint that validates its input and limits requests per visitor, then allow it in the content policy (`connect-src` in `vercel.json`) and rewrite `/privacy` and `/terms`.

## Security

The site stores nothing about anybody on a server, which removes most of what can be attacked. What is left:

| Risk | Control | Checked by |
| --- | --- | --- |
| Script injection | Content policy without inline scripts, no outside origins, typed text is only drawn or set as text | Injected scripts, handlers and requests are refused in a browser test |
| Data leaving the page | `connect-src 'self'`, `form-action 'none'` | Outgoing request and form post are refused |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` | `npm test` |
| Slow patterns (ReDoS) | No pattern is built from input; input is cut to 40 characters and matched one character or word at a time | Code in `help.js`, `name.js` |
| Tampered browser storage | Everything read back is limited, typed and checked against a list (`roll.js`, `name.js`) | Every page opens with rubbish in every key |
| Leaked secrets | There are none. `.env` files are ignored | `npm test` scans source and build |
| Vulnerable packages | Exact versions and a lockfile | `npm audit` |
| Sensors | Only this site's own pages may read how the phone is held. Readings move the eye and are not kept or sent. Camera, microphone, location and the rest stay blocked | `npm test` |
| Traffic floods | Static files on Vercel's network, covered by its automatic mitigation | Set a spend limit and firewall rules in the Vercel dashboard |
| Login, sessions, SQL, uploads, webhooks, replay | Not applicable: the site has none of these | |

## Credits

The code in this repository is the site. Libraries and the typeface keep their own licences, listed in [THIRD_PARTY.md](THIRD_PARTY.md). The dates on `/story` are real; ØYE is not.
