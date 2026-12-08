# CW2 runtime support

This companion contains the unchanged CW1 API source, original fixture generator and coordinates snapshot, plus isolated CW2 runner scripts. It makes the frontend review reproducible; the frontend is the assessed CW2 application.

Use Python 3.11+, MongoDB 8.0+ and Node.js 24. From this extracted folder:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-lock.txt
mkdir -p cw2/runtime/db
mongod --dbpath cw2/runtime/db --bind_ip 127.0.0.1 --port 27019
```

In another terminal, from the same extracted folder:

```sh
.venv/bin/python cw2/scripts/seed_database.py
.venv/bin/python cw2/scripts/serve_api.py
```

On Windows use `.venv\Scripts\python.exe` and the corresponding pip executable. The API listens at 127.0.0.1:5002 and uses database travel_ratings_cw2. The seed retains populated data. No MongoDB binary, local database files, tokens or actual environment secrets are included.

Extract Travel_Ratings_Frontend.zip separately. In its folder run `npm ci`, `npm run build`, and `npm run preview`. Open http://127.0.0.1:4200. Public browsing works without sign-in. Seed accounts: alice / CourseworkAlice!2026, bob / CourseworkBob!2026, admin / CourseworkAdmin!2026. These are synthetic coursework accounts. A new account can also be created in the UI.

Provide JWT_SECRET as a server environment variable if tokens must survive API restarts; otherwise the API generates a new signing secret per process. The local server serves the review environment.
