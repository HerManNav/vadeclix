# vadeclix

Spanish marketing site for a Barcelona web design business. Node serves static HTML, CSS and JavaScript and stores callback requests in SQLite. The site has no production package dependencies or third-party browser requests on load.

## Run locally

Use Node.js 24 or later. From the project folder, run `npm start` and open `http://127.0.0.1:3000`. Stop it with Ctrl+C. Install packages only for browser tests.

`PORT` overrides port 3000. `BIND_HOST` overrides the loopback address. `CALLBACK_DB_PATH` overrides `data/callbacks.sqlite`. Relative paths resolve from the working directory. `:memory:` is available for disposable test servers. Configure `PUBLIC_ORIGIN` to the public HTTPS origin when running behind a reverse proxy.

## Mobile layout and hosting

All visitors load the same page and stylesheet. The viewport tag and CSS media queries adapt the layout in the browser. At narrow widths, the hero map moves below the introduction and the contact section switches to one column. This works on static hosting and with the Node server.

Cloudflare Pages can serve the site assets from `public/`. Use that directory as the static build output. A static Pages deployment serves the layout and map. To receive callbacks with the current code, run the Node app on a Node.js 24+ host with persistent private storage. Cloudflare can proxy that host. One Cloudflare-native option is to adapt `POST /solicitudes` to a Pages Function or Worker, use D1 for storage, and update the private CSV export workflow. [Cloudflare Pages static HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) · [Cloudflare proxy](https://developers.cloudflare.com/dns/proxy-status/) · [Pages Functions](https://developers.cloudflare.com/pages/functions/) · [Cloudflare D1](https://developers.cloudflare.com/d1/)

## Where to make changes

| File | Responsibility |
| --- | --- |
| `public/index.html` | Homepage copy, pricing, illustrative template previews, callback fields, FAQ and footer. |
| `public/styles.css` | Layout, color, typography and responsive and reduced-motion styles. |
| `public/site.js` | Accessible pricing tabs, callback submission, cookie preferences and lazy map loading. |
| `public/motion.js` | Layered section transitions, pricing card flip, pointer-reactive dots and callback form highlight. |
| `public/city-map.js` | Original schematic of Barcelona and its Canvas 2D projection. Landmark geometry uses approximate locations and scale. `paintCity(canvas)` draws the resting view. |
| `public/assets/barcelona.webp` | Static map fallback for reduced motion, unavailable JavaScript or failed rendering. If the resting map changes, render `paintCity(canvas, undefined, 1.25)` and export it as WebP at quality `0.87`. |
| `public/legal.html` | Draft terms, privacy notice and cookie policy. |
| `server.mjs` | HTTP routes, request limits, native form fallback and static asset serving. |
| `src/callbacks.mjs` | Validation, transactional SQLite schema upgrade and CSV encoding. |
| `brand-concepts/` | Original logo proposals, including the Trazo and V/X studies. |
| `public/assets/brand.svg` | Final Fiel V/X logo for the site header, footer, and favicon. Each upper arm and its opposite short leg share one axis. |
| `brand-assets/vadeclix-fiel.gif` | Square marketing export of the current Fiel mark with transparent corners. |

Use `public/assets/brand.svg` as the source for the final logo. The Instagram link uses `@vadeclix`. Add a Facebook link when an account is available. Space Grotesk is bundled under its SIL Open Font License in `public/assets/space-grotesk-license.txt`.

Both plans and the callback form work with JavaScript disabled. The plan tabs support arrow keys and animate a flip when motion is enabled. Both faces fade out at the handoff to prevent an edge-on strip. Inactive tabs keep their content out of keyboard navigation. Pricing dots respond on fine-pointer devices. Clicking either pricing CTA highlights the form when it comes into view. Hero, plans and templates move and blur behind the incoming section near each scroll boundary. Plans has extra bottom padding so its cards stay visible longer before the templates slide in. Contact and the footer stay in normal flow. Focused content stays clear, and reduced motion uses native scrolling and a short static form outline. The combined phone and WhatsApp link opens WhatsApp. The cookie banner uses fixed positioning and moves above the copyright when the visitor reaches the footer. The terms link opens `/legal` at the top.

The map uses local assets and shows the landmarks through geometry. Its 4.7-second entrance leads into a 16-second clockwise-and-back loop. Rendering pauses offscreen and in hidden tabs. Reduced motion shows the static illustration. The scene includes Sagrada Família, Torre Glòries, Torre Mapfre and Hotel Arts at the Olympic Port, the Venetian Towers at Plaça Espanya, the Montjuïc Olympic mast, Torre de Collserola, Arc de Triomf, the Columbus Monument and Hotel W. The inland and waterfront landmarks use schematic positions on the Eixample axes. References include [Barcelona Turisme](https://www.barcelonaturisme.cat/wv3/en/page/4489/placa-espanya.html), [Santiago Calatrava](https://prod.calatrava.com/motion/montjuic-communications-tower-barcelona.html?image=1&view_mode=overview) and [Torre de Collserola](https://www.torredecollserola.com/torre-collserola).

Tower facets keep a fixed shade as the camera rotates. Wall outlines narrow with the projected width of each face, including sloping spires. Within the map's short rotation arc, the illustration uses the resting view to layer buildings and spires. The renderer sets that order once so overlapping rooftops stay in front of the same neighbors while their geometry turns. The animation draws at 1.5× resolution to smooth fine roof outlines on desktop and mobile.

After renderer changes, run the rotation regression in `test/assets.spec.mjs`. It checks nearby frames at angles where the Sagrada Família, Torre Glòries, edge-on walls and three groups of waterfront rooftops previously flashed.

The current map uses three matte violet materials across neighborhood buildings and landmarks. Each material defines a shaded wall, a lit wall and a roof. A shared outline, recessed attics on wider buildings and sparse façade bands keep detail readable at phone size.

### Landmark placement

Scene x increases northeast along the Eixample and scene y increases toward the sea. The two outer sites use compressed distances to fit the tile. The coordinates below are approximate reference points for maintaining their relationship to the existing landmarks.

| Landmark | Latitude, longitude | Scene location and identifying features |
| --- | --- | --- |
| Font Màgica de Montjuïc | 41.3712, 2.1517 | `[-4.07, .76]` on the axis through the Venetian Towers, toward Montjuïc. A low oval basin surrounds a fan of fixed water jets. [Barcelona Bus Turístic](https://www.barcelonabusturistic.cat/es/fuente-magica-de-montjuic) |
| Camp Nou | 41.3809, 2.1228 | `[-4.78, -1.48]` in western Les Corts, inland from Plaça Espanya. The open bowl and recessed pitch represent the stadium independently of its renovation phase. [Barcelona Bus Turístic](https://www.barcelonabusturistic.cat/es/camp-nou) |
| Park Güell | 41.4145, 2.1527 | `[.30, -2.40]` in the hills inland from the Sagrada Família. The wavy bench sits above the colonnade, with steps and two gatehouses below. [Barcelona Bus Turístic](https://www.barcelonabusturistic.cat/en/park-guell) · [Official park guide](https://parkguell.barcelona/en/park-guell/emblematic-features/hypostyle-room) |
| Les Tres Xemeneies | 41.4269, 2.2350 | `[5.02, .50]` at the northeastern end of the shoreline, representing the Sant Adrià de Besòs–Badalona waterfront beyond the river mouth. Three boiler houses support equal-height stacks alongside a low turbine hall. [Diputació de Barcelona heritage inventory](https://patrimonicultural.diba.cat/print/pdf/node/87050) |

The generator reserves the four footprints after placing the seeded neighborhoods. This keeps the surrounding streets stable when the new monuments are edited. Regenerate the WebP after changing the geometry and run the localized visual comparisons in `test/assets.spec.mjs`.

The Git tag `map-before-style-study` preserves the previous animated map and its matching static illustration, including the flicker fixes. Run this command from the repository root to switch the map back while keeping other site changes.

```powershell
git restore --source=map-before-style-study -- public/city-map.js public/assets/barcelona.webp
```

The Plantillas section uses illustrative thumbnails for restaurants, shops and professional services. Replace the relevant figure previews in `public/index.html` when real templates are commissioned.

## Brand exports

Use [vadeclix-fiel.gif](brand-assets/vadeclix-fiel.gif) for a 1080 × 1080 single-frame logo with transparent corners. Use the SVG source for scalable artwork and keep the GIF outside `public/`. If the mark changes, render `public/assets/brand.svg` to a transparent 1080 × 1080 PNG with a browser at device scale 1. Convert that PNG with FFmpeg and rerun the browser tests to check the export against the updated SVG.

```powershell
ffmpeg -i fiel.png -filter_complex '[0:v]split[image][colors];[colors]palettegen=reserve_transparent=1[palette];[image][palette]paletteuse=dither=none:alpha_threshold=128' -frames:v 1 brand-assets/vadeclix-fiel.gif
```

## Version history

The annotated local Git tag `v0.0.1` preserves the original site. The `v0.0.2` tag marks the revised layout, plans, map, legal draft and Fiel logo. To open a separate copy of the original, run `git worktree add --detach ../vadeclix-v0.0.1 v0.0.1` from the repository. Run the original and updated copies on distinct ports if both are open.

## Callback data and export

The form posts to `/solicitudes`. Name, phone and email are required. Sector, business name and comments are optional. The phone can be a WhatsApp number. SQLite adds an internal ID and UTC timestamp, and the server normalizes the phone and email domain. Use the CSV command to access records privately.

On first start after the update, the server adds a nullable `email` column in a SQLite transaction. Existing rows retain their values and have blank emails. New requests require email at the HTTP boundary. Older code can continue writing and reading its original columns, including if you temporarily restart the site from `v0.0.1`. Keep the additive column when rolling back the app so collected emails remain available. Back up the database before upgrading.

Run this command from the same working directory and with the same `CALLBACK_DB_PATH` as the server.

```powershell
npm run export:callbacks -- ./callbacks.csv
```

The exporter refuses to overwrite an existing file. It produces comma-separated UTF-8 with a BOM for spreadsheet imports. `correo_electronico` is appended after the original columns and stays blank for legacy records. Export works before the first server restart migrates the database. Values that could be interpreted as formulas, including international numbers starting with `+`, are prefixed with an apostrophe in the CSV. Import the phone column as text. Keep exports private and delete them when no longer needed.

## Test

```powershell
npm ci
npm test
npx playwright install chromium
npm run test:e2e
```

Both suites use disposable databases and fictitious callbacks. Playwright starts its own in-memory server on port 3184, independent of the normal preview. If Chromium is already installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its full executable path. To also run the mobile project with Safari's rendering engine, install WebKit with `npx playwright install webkit`, set `PLAYWRIGHT_MOBILE_ENGINE=webkit`, and rerun the browser suite. To target one area, pass a Playwright spec path after `npm run test:e2e --`.

| Suite | Behavior covered |
| --- | --- |
| `test/callbacks.test.mjs` | Callback field boundaries, normalization, HTTP method and origin policy, request size, response types, no-JavaScript errors, concurrent submissions, persistence after restart, older SQLite schemas and spreadsheet-safe exports. |
| `test/site.spec.mjs` | Spanish copy and plan terms, navigation and legal headings, contact form and network retry, no-JavaScript fallback, FAQ, cookie consent and footer, motion and card hover, 320–1440 px layout including the hero map breakpoint, and automated WCAG checks. |
| `test/interactions.spec.mjs` | Rapid plan switches, keyboard focus and form highlight, slide padding and blur, optional-field errors and duplicate-submit prevention, cookie dismissal and no third-party requests during local navigation. |
| `test/assets.spec.mjs` | Live brand placements, visual agreement between SVG and GIF, agreement between the canvas map and its WebP fallback, missing renderer and runtime reduced-motion changes. |

When changing the pricing or FAQ, check the same commercial terms in `public/legal.html`. When changing motion, cover both pointer and keyboard navigation with and without reduced motion. Regenerate the WebP if you change the map's resting artwork. Regenerate the marketing GIF when the brand SVG changes. Review the rendered artwork as well as the automated checks.

## Before going live

- Confirm the operator’s legal name, full address, applicable disclosures, hosting providers and retention process. The owner chose to defer the address and omit a tax or registration number from this draft. The callback form opens a conversation. A consumer agreement made entirely through an organized remote sales process can qualify as a distance contract even when both parties are in Barcelona. Review the website disclosure, pre-contractual information and withdrawal process before launch. [Spanish LSSI, Article 10](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10) · [Spanish consumer law, Articles 92 and 97](https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a92)
- The subscription costs 24.90 € including IVA. New customers get a free month starting at delivery. Delivery usually takes seven days. Cancellation is available at any time and stops the next charge. The one-time price is 99 € including IVA for both direct orders and plan switches. Both include a year of domain and hosting. For switches, that year starts on the switch date and earlier payments do not count toward the price. After the included year, domain renewal is estimated at 10 € plus IVA and hosting is billed separately. vadeclix is the domain holder and OVHcloud is the registrar. Departing customers can request a copy of site files or a domain transfer. Quote applicable fees for each case in advance. [OVHcloud guidance on domain holders](https://docs.ovhcloud.com/en/guides/web-cloud/domains/trade-domain)
- The privacy draft gives leads a maximum retention of 12 months from receipt, with earlier removal when follow-up is complete. GDPR bases retention on necessity. Set up a regular owner review for the callback database, CSV exports and backups before collecting live data. The local app preserves records for that review. [AEPD storage limitation guidance](https://www.aepd.es/derechos-y-deberes/cumple-tus-deberes/principios)
- Run behind HTTPS with a persistent private data volume and restricted filesystem access. Keep the database and exports outside the public directory. Set `PUBLIC_ORIGIN`, configure a modest rate limit for `POST /solicitudes` at the reverse proxy, and back up SQLite using an online backup or while the server is stopped.
