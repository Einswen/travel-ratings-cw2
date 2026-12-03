# Travel Ratings · CW2

Angular frontend for place discovery, live comparison and authenticated review management. The project reuses the CW1 Flask/MongoDB API without changing its endpoint implementations. CW2 runs against its own database.

## Start locally

Requirements: Node.js 24, npm 11, Python 3.11+, MongoDB 8.0+. The existing root `.venv` contains the Python dependencies in `requirements-lock.txt`.

From the repository root, start the separate MongoDB instance (leave it running):

```sh
mkdir -p cw2/runtime/db
.runtime/mongodb-macos-aarch64--8.0.34/bin/mongod --dbpath cw2/runtime/db --bind_ip 127.0.0.1 --port 27019 --nounixsocket
```

The bundled MongoDB path above is specific to this Mac. On another machine, use an installed `mongod` executable with the same arguments; omit `--nounixsocket` on Windows. If the database is already running, do not start a second process.

In another terminal:

```sh
.venv/bin/python cw2/scripts/seed_database.py
.venv/bin/python cw2/scripts/serve_api.py
```

Then, in another terminal:

```sh
cd cw2/frontend
npm ci
npm start
```

Open http://127.0.0.1:4200. The development proxy forwards `/api/**` to the API at http://127.0.0.1:5002. The seed script retains an existing CW2 database and does not reset CW1.

For the production build:

```sh
npm run build
npm run preview
```

Both frontend server options use port 4200; run one at a time. `preview` uses Node built-ins, serves SPA deep links, and proxies to port 5002. Set `PORT` and `API_URL` to change its bindings. The API runner accepts `CW2_MONGO_URI`, `CW2_DB_NAME`, and the existing `JWT_SECRET` environment variable. No secret is checked into the frontend; restarting the API invalidates existing tokens unless a stable server-side secret is supplied.

## Demonstration accounts

| Username | Password | Role |
|---|---|---|
| alice | CourseworkAlice!2026 | Traveller |
| bob | CourseworkBob!2026 | Traveller |
| admin | CourseworkAdmin!2026 | Administrator |

These are local synthetic-fixture credentials. You can also register a new account through the interface. Public discovery, comparison and insights do not require login. Review creation requires authentication; modification and deletion require ownership or the administrator role.

## Verification

```sh
npm run test:ci
npx playwright install chromium
npm run verify:browser
```

Browser checks require the production frontend and the isolated API/database to be running. They register a temporary user, exercise real HTTP changes, delete their review and deactivate the test account. Reports and screenshots are saved under `cw2/evidence/`; tokens and passwords are not written into reports. The version-pinned lockfile supports repeatable installation. Transitive tooling overrides resolve the registry advisories reported during initial installation; final audit results are saved with the evidence.

## Project map

- `frontend/src/app/core/`: typed API, URL filters, authentication, remote states and comparison storage.
- `frontend/src/app/pages/`: lazy-loaded discovery, details, comparison, insights, authentication and account routes.
- `frontend/src/app/shared/`: rating, loading and version-aware review editor.
- `frontend/tools/`: production server and repeatable browser acceptance checks.
- `scripts/`: isolated backend runner and non-destructive seed.
- `docs/`: editable English project documents.

The full assessment package, generated PDFs, private conversation appendix and self-assessment materials are retained locally, separately from this public source snapshot. Start with the repository-root README for portable setup instructions.

The data is synthetic. Ratings, access statements, addresses and price levels are fixtures, not verified claims about real venues. OpenStreetMap links open the listed coordinates in a separate tab; no map or image service is required to run the app.

Video is excluded from this work at the user's request. This package should be reviewed by the student before submission, including personal details, self-assessment, AI acknowledgement and independent understanding of the code.
