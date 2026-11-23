# vadeclix

Spanish marketing site for a Barcelona web design business. Node serves static HTML, CSS and JavaScript and stores callback requests in SQLite. The site has no production package dependencies or third-party browser requests on load.

## Run locally

Use Node.js 24 or later. From the project folder, run `npm start` and open `http://127.0.0.1:3000`. Stop it with Ctrl+C. Install packages only for browser tests.

`PORT` overrides port 3000. `BIND_HOST` overrides the loopback address. `CALLBACK_DB_PATH` overrides `data/callbacks.sqlite`. Relative paths resolve from the working directory. `:memory:` is available for disposable test servers. Configure `PUBLIC_ORIGIN` to the public HTTPS origin when running behind a reverse proxy.

## Where to make changes

| File | Responsibility |
| --- | --- |
| `public/index.html` | Homepage copy, plan content, callback fields, FAQ, footer and cookie controls. |
| `public/styles.css` | Layout, color, typography and responsive and reduced-motion styles. |
| `public/site.js` | Pricing tabs, callback submission, cookie preferences and map scroll behavior. |
| `public/city-map.js` | Original schematic of Barcelona and its Canvas 2D projection. `paintCity(canvas)` draws the resting view. |
| `public/assets/barcelona.webp` | Static map fallback for reduced motion, unavailable JavaScript or failed rendering. If the resting map changes, render `paintCity(canvas, undefined, 1.25)` and export it as WebP at quality `0.87`. |
| `public/legal.html` | Draft terms, privacy notice and cookie policy. |
| `server.mjs` | HTTP routes, request limits, native form fallback and static asset serving. |
| `src/callbacks.mjs` | Validation, database schema and CSV encoding. |

Replace the interim logo asset at `public/assets/brand.svg` or update the header, footer, legal page and favicon references together. Add real social profile links in the footer when the accounts are ready. Space Grotesk is bundled under its SIL Open Font License in `public/assets/space-grotesk-license.txt`.

Both plans and the callback form remain usable with JavaScript disabled. With JavaScript enabled, the plan selector uses keyboard-navigable tabs and the form shows Spanish errors beside their fields. The map makes no API calls. Its entrance rotation lasts 4.7 seconds and ends early when it leaves the viewport. Reduced motion uses the static illustration and disables the scroll effect.

## Callback data and export

The form posts to `/solicitudes`. It asks for name and phone, with optional sector, company and comments. SQLite adds an internal ID and a UTC timestamp. Phone numbers are normalized. The server does not expose submissions or exports over HTTP. Cookies and IP addresses are not stored in the callback database.

Run this command from the same working directory and with the same `CALLBACK_DB_PATH` as the server.

```powershell
npm run export:callbacks -- ./callbacks.csv
```

The exporter refuses to overwrite an existing file. It produces comma-separated UTF-8 with a BOM for spreadsheet imports. Values that could be interpreted as formulas, including international numbers starting with `+`, are prefixed with an apostrophe in the CSV. Import the phone column as text. Keep exports private and delete them when no longer needed.

## Test

```powershell
npm ci
npm test
npx playwright install chromium
npm run test:e2e
```

The Node tests cover validation, HTTP responses, concurrent saves, SQLite persistence and CSV export. Playwright covers navigation, both pricing tabs, FAQ, cookie choices, callback validation and recovery, basic accessibility checks, and reduced motion. The layout test checks widths from 320 to 1440 pixels. Tests use disposable databases. If Chromium is already installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its full executable path. To check Safari's rendering engine, run `npx playwright install webkit`, set `PLAYWRIGHT_MOBILE_ENGINE=webkit`, and run `npm run test:e2e`.

## Before going live

- Confirm the legal operator's name, tax ID, address, any applicable registration details, hosting recipients and retention process. Update `public/legal.html` with the actual information. The supplied postal district and brand name are the only address and identity details in the draft. [Spanish LSSI, Article 10](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10)
- Confirm the first-month offer before publishing. The local draft uses the requested review condition. Google Maps prohibits offering free or discounted services in exchange for reviews. [Google Maps policy](https://support.google.com/business/answer/7400114?hl=en)
- Run behind HTTPS with a persistent private data volume and restricted filesystem access. Keep the database and exports outside the public directory. Set `PUBLIC_ORIGIN`, configure a modest rate limit for `POST /solicitudes` at the reverse proxy, and back up SQLite using an online backup or while the server is stopped.
