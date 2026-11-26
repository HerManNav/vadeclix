# vadeclix

Spanish and Catalan marketing site for a Barcelona web design business. Cloudflare Workers can serve the site and save callback requests in D1. The standalone Node server uses SQLite. The site has no production package dependencies or third-party browser requests on load.

## Test the Cloudflare deployment locally

Use Node.js 24 or later and run these commands from the repository root.

```powershell
npm ci
npm run preview:cloudflare
```

Open [the contact form](http://127.0.0.1:3175/#contacto) and submit fictitious details. The form displays “Solicitud recibida” after the database accepts the request. To check the row, open [Local Explorer](http://127.0.0.1:3175/cdn-cgi/local/explorer) and select the D1 database and its `callbacks` table. Wrangler stores the local database under the ignored `.wrangler/` directory and keeps it across preview restarts. [Cloudflare Local Explorer](https://developers.cloudflare.com/workers/local-development/local-explorer/)

## Publish from GitHub

The `vadeclix` Worker is connected to `HerManNav/vadeclix` in **Workers & Pages → vadeclix → Settings → Builds**. A push to `main` runs `npm test` and then `npx wrangler deploy` from the repository root with `NODE_VERSION=24`. Preview builds are disabled. Check the resulting version in **Deployments**, then open the [Worker site](https://vadeclix.ge-najim.workers.dev/). [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)

The public site is [vadeclix.es](https://vadeclix.es/). Its Custom Domain is managed on the existing Worker's **Domains** tab. Cloudflare publishes the assets in `public/` and runs `worker.mjs` for the callback routes. The database ID in `wrangler.jsonc` points to the existing D1 database so GitHub builds retain prior submissions. The first valid callback initializes the table. Wrangler simulates D1 and email delivery locally.

Cloudflare DNS gives `www` a proxied `A` record at `192.0.2.0` for edge redirects. In **Rules → Redirect Rules**, the `www` rule matches both HTTP and HTTPS. The apex rule matches plain HTTP on `vadeclix.es`. Both return a permanent `301` to `https://vadeclix.es` and preserve the path and query string. After changing DNS or redirect rules, use `curl.exe -I` to check the three redirecting variants and confirm the HTTPS apex responds with `200`. [Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/#redirect-between-www-and-root-domain)

## Run the standalone Node server

Use Node.js 24 or later. From the project folder, run `npm start` and open `http://127.0.0.1:3000`. Stop it with Ctrl+C. The standalone server has no runtime package dependencies.

`PORT` overrides port 3000. `BIND_HOST` overrides the loopback address. `CALLBACK_DB_PATH` overrides `data/callbacks.sqlite`. Relative paths resolve from the working directory. `:memory:` is available for disposable test servers. Configure `PUBLIC_ORIGIN` to the public HTTPS origin when running behind a reverse proxy.

## Mobile layout and hosting

Each language version uses the same responsive layout on desktop and mobile. The viewport tag and CSS media queries adapt the layout in the browser. At narrow widths, the hero map moves below the introduction and the contact section switches to one column. This works on static hosting and with the Node server.

## Where to make changes

| File | Responsibility |
| --- | --- |
| `public/index.html` | Homepage copy, pricing, linked template previews, callback fields, FAQ and footer. |
| `public/styles.css` | Layout, color, typography, sticky header and cookie notice, and responsive and reduced-motion styles. |
| `public/site.js` | Accessible pricing tabs, callback submission, cookie preferences and lazy map loading. |
| `public/motion.js` | Sticky panel measurement and blur thresholds, pricing card flip, pointer-reactive dots and callback form highlight. |
| `public/city-map.js` | Dedicated worker that draws the rotating Barcelona map on an OffscreenCanvas. The module also exports `paintCity(canvas)` to draw the resting view for the poster and visual tests. |
| `public/assets/barcelona.webp` | Static map fallback for reduced motion, unavailable JavaScript or failed rendering. If the resting map changes, render `paintCity(canvas, undefined, 1.25)` and export it as WebP at quality `0.87`. |
| `public/legal.html` | Draft terms, privacy notice and cookie policy. |
| `server.mjs` | HTTP routes, request limits, native form fallback and static asset serving. |
| `worker.mjs` and `wrangler.jsonc` | Cloudflare routes, static assets and the D1 binding. |
| `src/callback-alert.mjs` | Cloudflare Email Sending after a successful D1 insert. |
| `src/callback-http.mjs` and `src/validate-callback.mjs` | Request handling and validation shared by Node and Cloudflare. |
| `src/callbacks.mjs` and `src/callback-schema.mjs` | SQLite storage and upgrade, shared D1 schema, and CSV encoding. |
| `brand-concepts/` | Original logo proposals, including the Trazo and V/X studies. |
| `public/assets/brand.svg` | Final Fiel V/X logo for the site header, footer, and favicon. Each upper arm and its opposite short leg share one axis. |
| `brand-assets/vadeclix-fiel.gif` | Square marketing export of the current Fiel mark with transparent corners. |

Use `public/assets/brand.svg` as the source for the final logo. The Instagram link uses `@vadeclix`. Add a Facebook link when an account is available. Space Grotesk is bundled under its SIL Open Font License in `public/assets/space-grotesk-license.txt`.

Both plans and the callback form work with JavaScript disabled. The plan tabs support arrow keys and animate a flip when motion is enabled. Both faces fade out at the handoff to prevent an edge-on strip. Inactive tabs keep their content out of keyboard navigation. Pricing dots respond on fine-pointer devices. Clicking either pricing CTA highlights the form when it comes into view. The combined phone and WhatsApp link opens WhatsApp. The cookie notice uses CSS sticky positioning inside a page-height overlay that ends above the copyright. A ResizeObserver measures the notice and the copyright when their sizes change. The terms link opens `/legal` at the top.

On desktop, tablet and phone, plans covers the hero, templates covers plans, and contact covers templates. Each incoming panel moves with native document scrolling. A short outgoing section rests below the header. A section taller than the available screen scrolls until its bottom becomes visible, then rests while the next section covers it. Contact, FAQ and footer share ordinary document flow.

`setupSlideCovers()` measures each outgoing section’s border box with a ResizeObserver. CSS uses that height and the stable small viewport height (`svh`) to set its sticky inset. A spacer extends the sticky section’s containing block, and an equal negative margin keeps the next section at its original position. If keyboard focus reaches a control hidden by the header or an incoming panel, the page brings that control back into view. Reduced motion and browsing without JavaScript use normal document flow.

The outgoing content blends progressively with a 1.65 CSS pixel blur as the next panel covers it. Mixing the sharp and softened pixels makes small changes visible on browsers that round neighboring blur radii to the same result. IntersectionObserver tracks ten increments up to 78% coverage and clears the blur once the panel is covered. When crossings come less than 100 ms apart, the browser uses a simpler blur and restores the blend when scrolling settles. The incoming content, header and contact form stay sharp. Keyboard focus clears the blur immediately. Maintain this effect without per-scroll layout reads or writes.

The map uses local assets and shows the landmarks through geometry. Its 4.7-second entrance leads into a 16-second clockwise-and-back loop. The map keeps rotating during scroll while it is visible. It pauses when the map leaves the viewport, plans reaches the header and covers the hero, or the tab is hidden. It resumes from the same angle when visible again. Reduced motion shows the static illustration. The scene includes Sagrada Família, Torre Glòries, Torre Mapfre and Hotel Arts at the Olympic Port, the Venetian Towers at Plaça Espanya, the Montjuïc Olympic mast, Torre de Collserola, Arc de Triomf, the Columbus Monument and Hotel W. The inland and waterfront landmarks use schematic positions on the Eixample axes. References include [Barcelona Turisme](https://www.barcelonaturisme.cat/wv3/en/page/4489/placa-espanya.html), [Santiago Calatrava](https://prod.calatrava.com/motion/montjuic-communications-tower-barcelona.html?image=1&view_mode=overview) and [Torre de Collserola](https://www.torredecollserola.com/torre-collserola).

The rendered canvas accepts left-button drags and horizontal touch gestures. Pointer capture holds the gesture outside the canvas. Vertical touch movement and pinch zoom use the browser’s native behavior. A half turn takes 80% of the canvas width with a mouse or 95% with a finger. On release, the worker eases along the shortest path back to its resting view over 1.35 seconds. It draws at shorter intervals during this return, then restarts the normal loop.

Tower facets keep a fixed shade as the camera rotates. Wall outlines narrow with the projected width of each face, including sloping spires. The renderer orders buildings and spires from far to near using their footprint centers at the current angle. Extruded landmarks draw the facing walls and roof surfaces, and façade details fade when seen edge-on. The renderer caches terrain contours and projects each building vertex once per height.

Touch and narrow layouts use a 720 × 520 canvas. While the page scrolls, the worker keeps the rotation moving with a 120 ms draw delay, then returns to its usual 50 ms delay after 160 ms without scrolling. Desktop uses 1080 × 780 and a 40 ms delay. Pointer movement queues a single draw with the latest position.

The homepage displays the static map immediately and starts the worker when the map enters view. IntersectionObserver watches the map and a hidden range spanning the hero up to the point where plans fully covers it. The range keeps visibility correct after direct scrollbar jumps and reversals even when sticky positioning leaves the canvas inside the viewport. The worker handles geometry and canvas drawing off the page’s main thread. Browsers without worker canvas support keep the static illustration. After renderer changes, run `test/assets.spec.mjs`. It checks map behavior during gestures and compares nearby frames at angles where the Sagrada Família, Torre Glòries, edge-on walls and three groups of waterfront rooftops previously flashed.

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

The [Spanish gallery](http://127.0.0.1:3000/#plantillas) and [Catalan gallery](http://127.0.0.1:3000/ca/#plantillas) link to the matching language of each fictional shop. The Spanish pages live under `public/`, Catalan under `public/ca/`, and English showcases under `public/en/plantillas/`. Update the sibling HTML files together when editing copy or structure. The main site also has a Catalan legal page and callback flow.

Each showcase shares its assets across languages from `public/plantillas/<slug>/`. The Spanish and Catalan galleries use screenshots named `portada.webp` and `portada-ca.webp`. The URL selects the language, with Spanish at `/`. When a visitor switches languages, `language.js` transfers the vertical scroll position to the next page in the same tab. Reopening a showcase from the gallery starts it in the gallery’s language. The demo contact forms use `demo-form.js` to show a local confirmation without sending or storing entries.

## Brand exports

Use [vadeclix-fiel.gif](brand-assets/vadeclix-fiel.gif) for a 1080 × 1080 single-frame logo with transparent corners. Use the SVG source for scalable artwork and keep the GIF outside `public/`. If the mark changes, render `public/assets/brand.svg` to a transparent 1080 × 1080 PNG with a browser at device scale 1. Convert that PNG with FFmpeg and rerun the browser tests to check the export against the updated SVG.

```powershell
ffmpeg -i fiel.png -filter_complex '[0:v]split[image][colors];[colors]palettegen=reserve_transparent=1[palette];[image][palette]paletteuse=dither=none:alpha_threshold=128' -frames:v 1 brand-assets/vadeclix-fiel.gif
```

## Version history

The annotated local Git tag `v0.0.1` preserves the original site. The `v0.0.2` tag marks the revised layout, plans, map, legal draft and Fiel logo. To open a separate copy of the original, run `git worktree add --detach ../vadeclix-v0.0.1 v0.0.1` from the repository. Run the original and updated copies on distinct ports if both are open.

## Callback data and export

The form posts to `/solicitudes`. Name, phone and email are required. Sector, business name and comments are optional. The phone can be a WhatsApp number. New rows store `created_at` in `Europe/Madrid` with the applicable UTC offset, so Local Explorer shows Barcelona's clock time in both winter and summer. A legacy timestamp ending in `Z` still represents UTC. The nullable `location` column contains the approximate city and two-letter country code Cloudflare reports. It stays empty on loopback, in the standalone Node server, and when Cloudflare provides neither value. The app stores no IP address in the callback row. [Cloudflare request metadata](https://developers.cloudflare.com/workers/runtime-apis/request/#incomingrequestcfproperties)

After a successful submission, the form clears its fields and closes the optional section. The form panel and submit button briefly flash when the form is in view and reduced motion is off. The confirmation stays steady and visible below the sticky header when the form is in view. Name, phone and email use native browser autocomplete. The browser controls what it saves and suggests based on its settings and profile. The form removes any value stored by the former phone checkbox. Without JavaScript, the server redirects to a confirmation page with the same wording.

Export the local Cloudflare test submissions with `npm run export:callbacks:cloudflare -- ./callbacks-test.csv`. After publication, add `--remote` to export from the account’s D1 database using Wrangler authentication. Run both commands from the repository root and keep CSV exports outside `public/`. [Cloudflare D1 CLI](https://developers.cloudflare.com/d1/wrangler-commands/)

On first start after the update, the standalone Node server adds missing `email` and `location` columns in a SQLite transaction. The Worker adds `location` on the first valid submission to an older D1 database. Existing rows retain their values. New requests require email at the HTTP boundary. Older code can continue writing and reading its original columns, including if you temporarily restart the site from `v0.0.1`. Keep the added columns on rollback so collected values remain available. Back up the database before upgrading.

For the standalone Node server, run this command from the same working directory and with the same `CALLBACK_DB_PATH` as the server.

```powershell
npm run export:callbacks -- ./callbacks.csv
```

Both exporters refuse to overwrite an existing file and produce comma-separated UTF-8 with a BOM for spreadsheet imports. `fecha_utc` keeps its original UTC format. `ubicacion` follows `correo_electronico`, with empty cells when the database has no value. Export also works before the database acquires the new columns. Values that could be interpreted as formulas, including international numbers starting with `+`, are prefixed with an apostrophe in the CSV. Import the phone column as text. Keep exports private and delete them when no longer needed.

## Callback email alerts

Cloudflare Email Sending requires Cloudflare DNS. Before switching nameservers, copy and check the existing OVH DNS records, including the mail records, so the OVH mailbox can stay in service. Onboard `avisos.vadeclix.es` as an outbound sending domain. Add `clientes@vadeclix.es` as a destination address and confirm the link Cloudflare sends to that inbox. The Worker uses a native `send_email` binding restricted to that destination. [Cloudflare sender setup](https://developers.cloudflare.com/email-service/get-started/send-emails/) · [Destination verification](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)

The Worker sends **Nueva solicitud de contacto** from `formulario@avisos.vadeclix.es` to `clientes@vadeclix.es` in the background after D1 saves the row. The plain-text email includes the callback ID, Barcelona timestamp, contact details, business name, sector, approximate location and comments. Treat these emails as callback records when applying the retention period. If sending fails, the form stays confirmed and the callback remains in D1. Check Workers logs for `Callback email alert failed` and use the ID to find the record.

With `npm run preview:cloudflare`, Wrangler simulates delivery and logs the message details and local text file. After deploying, submit a fictitious callback and check both the D1 row and the inbox. The standalone Node server saves the request in SQLite. [Cloudflare local mail simulation](https://developers.cloudflare.com/email-service/observability/local-development/sending/)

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
| `test/callbacks.test.mjs` | Callback field boundaries, normalization, HTTP method and origin policy, request size, response types, no-JavaScript errors, concurrent submissions, persistence after restart, Madrid daylight-saving offsets, older SQLite schemas and spreadsheet-safe exports. |
| `test/cloudflare.test.mjs` | Worker routing, static headers, request validation, concurrent initialization, native redirects, reported location, legacy upgrades and email alerts after D1 saves. |
| `test/site.spec.mjs` | Spanish copy and plan terms, navigation and legal headings, contact form and network retry, no-JavaScript fallback, FAQ, cookie consent and footer, motion and card hover, 320–1440 px layout including the hero map breakpoint, and automated WCAG checks. |
| `test/interactions.spec.mjs` | Rapid plan switches, keyboard focus and form highlight, outgoing blur on scroll reversals and direct jumps, reduced-motion scrolling, optional-field errors, duplicate-submit prevention, native contact autocomplete markup, removal of old phone storage, cookie dismissal and no third-party requests during local navigation. |
| `test/scroll.spec.mjs` | Native Chromium scrollbar drags and emulated touch swipes. Checks that all three incoming panels cover the outgoing panel, reverse in the correct order and stay within the distance scrolled. |
| `test/assets.spec.mjs` | Live brand placements, SVG/GIF and map/poster comparisons, worker rendering, map dragging and return to rest, native vertical swipes over the map, and reduced motion. |

For scroll changes, run `npm run test:e2e -- test/scroll.spec.mjs` and inspect a Chromium Performance trace. Compare the same scrollbar drag and touch swipes in both directions, starting at the top with the same viewport and cookie state. Repeat immediately on a fresh page load and after the map starts rotating. Include a 4× CPU slowdown on the phone profile. Check frame intervals and canvas draws during input as well as the final scroll position.

When changing the pricing or FAQ, check the same commercial terms in `public/legal.html`. When changing motion, cover both pointer and keyboard navigation with and without reduced motion. Regenerate the WebP if you change the map's resting artwork. Regenerate the marketing GIF when the brand SVG changes. Review the rendered artwork as well as the automated checks.

## Before going live

- Confirm the operator’s legal name, full address, applicable disclosures, hosting providers and retention process. The owner chose to defer the address and omit a tax or registration number from this draft. The callback form opens a conversation. A consumer agreement made entirely through an organized remote sales process can qualify as a distance contract even when both parties are in Barcelona. Review the website disclosure, pre-contractual information and withdrawal process before launch. [Spanish LSSI, Article 10](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10) · [Spanish consumer law, Articles 92 and 97](https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555#a92)
- The subscription costs 24.90 € including IVA. New customers get a free month starting at delivery. Delivery usually takes seven days. Cancellation is available at any time and stops the next charge. The one-time price is 99 € including IVA for both direct orders and plan switches. Both include a year of domain and hosting. For switches, that year starts on the switch date and earlier payments do not count toward the price. After the included year, domain renewal is estimated at 10 € plus IVA and hosting is billed separately. vadeclix is the domain holder and OVHcloud is the registrar. Departing customers can request a copy of site files or a domain transfer. Quote applicable fees for each case in advance. [OVHcloud guidance on domain holders](https://docs.ovhcloud.com/en/guides/web-cloud/domains/trade-domain)
- The privacy draft gives leads a maximum retention of 12 months from receipt, with earlier removal when follow-up is complete. GDPR bases retention on necessity. Set up a regular owner review for the callback database, CSV exports and backups before collecting live data. The local app preserves records for that review. [AEPD storage limitation guidance](https://www.aepd.es/derechos-y-deberes/cumple-tus-deberes/principios)
- For a standalone Node deployment, run behind HTTPS with a persistent private data volume and restricted filesystem access. Keep the database and exports outside the public directory. Set `PUBLIC_ORIGIN`, configure a modest rate limit for `POST /solicitudes` at the reverse proxy, and back up SQLite using an online backup or while the server is stopped.
