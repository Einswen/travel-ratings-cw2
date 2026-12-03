# Travel Ratings Angular frontend

Place discovery, live comparison, rating insights and authenticated review management for COM661 CW2.

## Run

Use Node.js 24 and npm 11. Install exactly the locked dependencies:

```sh
npm ci
npm start
```

Open http://127.0.0.1:4200. The API must be running at http://127.0.0.1:5002; `/api/**` is forwarded through `proxy.conf.json`. The separate runtime-support ZIP or the parent `cw2/README.md` explains the unchanged Flask/MongoDB backend and isolated seed database.

```sh
npm run build
npm run preview
```

`preview` serves the production build with SPA fallback and a same-origin API proxy. Run either development or preview, not both on port 4200. `PORT` and `API_URL` configure preview; edit `proxy.conf.json` for the development proxy target.

## Verify

```sh
npm run test:ci
npx playwright install chromium
npm run verify:browser
```

The browser run requires the preview and API/database to be running. It writes reports to the sibling `evidence/` folder, creates a temporary synthetic account, cleans up its review and deactivates that account. No credentials are written to the report.

The source uses Angular standalone components, lazy routes, reactive forms, strict typed HTTP, signals and RxJS. Source tests are under `src/app/`; `tools/verify-browser.mjs` checks actual persistent flows and accessibility. Documentation and source listing are supplied separately. `node_modules`, `.angular` and build output are intentionally excluded from the code ZIP.
