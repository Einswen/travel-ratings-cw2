# API Endpoints Summary

## Purpose and scope

The Travel Ratings frontend is an Angular application served from `http://127.0.0.1:4200`. It calls the CW1 Flask and MongoDB API through the same-origin prefix `/api/v1`, which the development server and the production preview proxy to `http://127.0.0.1:5002`. Keeping the API on the frontend origin removes the need for broad CORS permissions on the existing backend.

The frontend exercises **42 business method/path combinations**: the 41 CW1 endpoints plus one administrator account update added for CW2. Each one is reached by a user action in the application and observed in the browser request log.

## Changes since CW1

| Category | Endpoints | Change |
|---|---|---|
| Added | `PATCH /users/{user_id}` | Administrators change a display name, role or account status |
| Modified | None | No endpoint was changed for CW2 |
| Reused | 41 method/path combinations | Every CW1 business endpoint is used by the interface |

Backend source: `Travel_Ratings_Runtime_Support.zip`.

## Endpoint index

### Service and authentication

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/health` | Service and database availability | Public |
| POST | `/auth/register` | Create an account and return it | Public |
| POST | `/auth/login` | Verify credentials and issue an expiring JWT | Public |
| POST | `/auth/logout` | Revoke the current token server-side | Authenticated |

### Accounts

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/users` | Paginated account directory | Administrator |
| PATCH | `/users/{user_id}` | Change a display name, role or account status | Administrator |
| GET | `/users/me` | Restore the current identity | Authenticated |
| PATCH | `/users/me` | Update the display name | Authenticated |
| DELETE | `/users/me` | Deactivate the account and end its sessions | Authenticated; administrator self-deactivation refused |

### Cities

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/cities` | Paginated city list with name and country filters | Public |
| POST | `/cities` | Create a city | Administrator |
| GET | `/cities/{city_id}` | City with its embedded places | Public |
| PATCH | `/cities/{city_id}` | Partial update of an existing city | Administrator; If-Match |
| PUT | `/cities/{city_id}` | Replace the editable city fields, keeping nested places | Administrator; If-Match |
| DELETE | `/cities/{city_id}` | Delete the city and its nested records | Administrator; If-Match |

### Places

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/cities/{city_id}/places` | City-scoped place list with filters | Public |
| POST | `/cities/{city_id}/places` | Create a place inside a city | Administrator |
| GET | `/cities/{city_id}/places/{place_id}` | Place detail with rating summary | Public |
| PATCH | `/cities/{city_id}/places/{place_id}` | Partial update of a place | Administrator; If-Match |
| PUT | `/cities/{city_id}/places/{place_id}` | Replace the editable place fields | Administrator; If-Match |
| DELETE | `/cities/{city_id}/places/{place_id}` | Delete a place and its reviews | Administrator; If-Match |

### Reviews

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `.../places/{place_id}/reviews` | Paginated reviews with date or rating ordering | Public |
| POST | `.../places/{place_id}/reviews` | Publish a review | Authenticated |
| GET | `.../reviews/{review_id}` | Single review with its version | Public |
| PATCH | `.../reviews/{review_id}` | Partial update of rating or comment | Author or administrator; If-Match |
| PUT | `.../reviews/{review_id}` | Replace rating and comment | Author or administrator; If-Match |
| DELETE | `.../reviews/{review_id}` | Delete a review and its replies and likes | Author or administrator; If-Match |

### Replies and helpful votes

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `.../reviews/{review_id}/replies` | Paginated discussion | Public |
| POST | `.../reviews/{review_id}/replies` | Add a reply | Authenticated |
| GET | `.../replies/{reply_id}` | Single reply with its version | Public |
| PATCH | `.../replies/{reply_id}` | Partial update of reply text | Author or administrator; If-Match |
| PUT | `.../replies/{reply_id}` | Replace reply text | Author or administrator; If-Match |
| DELETE | `.../replies/{reply_id}` | Delete a reply | Author or administrator; If-Match |
| GET | `.../reviews/{review_id}/likes` | Helpful-vote collection | Public |
| PUT | `.../reviews/{review_id}/likes/me` | Mark helpful; repeated calls return the existing vote | Authenticated; If-Match |
| DELETE | `.../reviews/{review_id}/likes/me` | Remove the helpful vote; repeated calls stay successful | Authenticated; If-Match |

### Discovery and analytics

| Method | Path | Purpose | Access |
|---|---|---|---|
| GET | `/places` | Cross-city place search with combined filters, sorting and pagination | Public |
| GET | `/cities/nearby` | Cities within a radius, with measured distance | Public |
| GET | `/analytics/rankings` | Mean rating above a review threshold | Public |
| GET | `/analytics/summary` | Totals, category counts and the global star distribution | Public |
| GET | `/analytics/trends` | Period averages, rolling mean and cumulative count | Public |
| GET | `/admin/audit` | Paginated mutation history | Administrator |

`...` expands to `/api/v1/cities/{city_id}/places/{place_id}`.

## Request and response conventions

### Pagination

List endpoints return the same envelope:

```json
{ "data": [], "page": 1, "page_size": 10, "total": 100, "pages": 10 }
```

`page` starts at 1 and is bounded at 1,000,000; `page_size` is bounded at 1–100. The city catalog asks for `page_size=100` and walks every page, so a dataset larger than one page stays selectable.

### Filtering and ordering

`GET /places` accepts `q`, `country`, `category`, `min_rating`, `max_rating`, `accessible`, `sort`, `order`, `page` and `page_size`. `sort` accepts `name`, `rating` or `review_count`; `order` accepts `asc` or `desc`. An inverted `min_rating`/`max_rating` pair is rejected with 400 before the request leaves the browser. `GET /cities` accepts `name`, `country`, `sort` (`name` or `country`), `order`, `page` and `page_size`.

### Authentication

Protected requests carry `Authorization: Bearer <token>`. The interceptor attaches the header only to the application's own `/api/v1/` prefix. Tokens expire after one hour; logout adds the token identifier to a revocation collection, and a protected 401 clears the local session.

### Conditional requests

A resource response carries a strong ETag derived from the parent city's `version`. Mutations send the version the user read:

```
PATCH /api/v1/cities/{city_id}/places/{place_id}/reviews/{review_id}
If-Match: "3"
Content-Type: application/json

{"rating": 5}
```

- A stale `If-Match` returns **412** before any change.
- A concurrent replacement of the same city document returns **409**.
- A successful mutation returns the new ETag and increments the version.

Because the ETag belongs to the city document, a change elsewhere in the same city can also reject a review edit. The interface treats that case as a version conflict: the draft stays in the form and the user reloads the saved representation explicitly.

### Errors

Error responses use one shape:

```json
{"error": {"status": 400, "message": "page must be an integer from 1 to 1000000."}}
```

| Status | Cause |
|---|---|
| 400 | Invalid field, type, range, unknown field or malformed JSON |
| 401 | Missing, malformed, expired or revoked token |
| 403 | Role or ownership refusal |
| 404 | Unknown identifier, including a child requested under the wrong parent |
| 409 | Capacity limit or concurrent document replacement |
| 412 | `If-Match` does not match the current version |
| 413 | City document exceeds the 15 MiB application limit |
| 415 | Request body is not JSON |
| 503 | MongoDB unavailable |

The interface maps these to user-facing states: 400 shows the API message next to the form, 401 opens sign-in, 403 explains the permission, 404 offers a return path, 409 and 412 preserve the draft, and network or 5xx errors offer an explicit retry.

## Representative exchanges

Captured from the running application and API. Identifiers and timings differ between runs.

**Combined search** `GET /api/v1/places?country=Japan&category=Museum&q=Museum&min_rating=1&max_rating=5&sort=rating&order=desc&page_size=1`

```json
{
  "data": [{
    "_id": "080b13b3ffac961636614f36",
    "name": "Kyoto Art and Memory Museum",
    "city_id": "a284c9dc5cf9a4933816e721",
    "city_name": "Kyoto",
    "country": "Japan",
    "category": "Museum",
    "average_rating": 3.0,
    "review_count": 4,
    "star_distribution": {"1": 0, "2": 2, "3": 1, "4": 0, "5": 1},
    "accessible": true,
    "price_level": 2
  }],
  "page": 1, "page_size": 1, "total": 2, "pages": 2
}
```

`average_rating`, `review_count` and `star_distribution` are computed by the aggregation pipeline, so the client displays values the server currently holds.

**Nearby cities** `GET /api/v1/cities/nearby?longitude=-0.1276&latitude=51.5072&radius_km=1`

```json
{
  "data": [{
    "_id": "5f549ce696b8f77ff0f3f6a9",
    "name": "London",
    "country": "United Kingdom",
    "distance_metres": 29.674974115038708
  }]
}
```

`distance_metres` comes from `$geoNear`; the interface converts it to kilometres for display and keeps the coordinate link for the map.

**Rating trend** `GET /api/v1/analytics/trends?category=Museum&interval=month`

```json
{
  "data": [
    {"category": "Museum", "period": "2026-01-01T00:00:00", "review_count": 85,
     "average_rating": 3.329, "rolling_average_rating": 3.329, "cumulative_reviews": 85},
    {"category": "Museum", "period": "2026-02-01T00:00:00", "review_count": 70,
     "average_rating": 3.2, "rolling_average_rating": 3.265, "cumulative_reviews": 155}
  ]
}
```

**Sign in** `POST /api/v1/auth/login`

```json
{"username": "alice", "password": "CourseworkAlice!2026"}
```

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…",
  "token_type": "Bearer",
  "expires_in": 3600,
  "user": {"_id": "dabd1db8d35ab13106274f61", "username": "alice", "display_name": "Alice", "role": "user"}
}
```

**Publish a review** `POST /api/v1/cities/{city_id}/places/{place_id}/reviews`

```json
{"rating": 4, "comment": "Quiet galleries and a good café on the ground floor."}
```

Response `201 Created` with `Location: /api/v1/cities/{city_id}/places/{place_id}/reviews/{review_id}` and `ETag: "1"`.

**Stale edit** `PATCH /api/v1/cities/{city_id}/places/{place_id}/reviews/{review_id}` with `If-Match: "0"` while the resource is at version 1:

```json
{"error": {"message": "If-Match does not match the current resource version.", "status": 412}}
```

The same request with `If-Match: "1"` returns `200 OK`, the updated review and `ETag: "2"`.

**Validation refusal** `GET /api/v1/cities?page=0`

```json
{"error": {"message": "page must be an integer from 1 to 1000000.", "status": 400}}
```

**Missing credentials** `GET /api/v1/users/me` without a token

```json
{"error": {"message": "Supply an Authorization: Bearer token.", "status": 401}}
```

## Data models

The frontend types every response. Identifiers and timestamps stay strings at the HTTP boundary; `utcTimestamp` marks the API's zone-less UTC datetimes before browser formatting.

```ts
interface Page<T> { data: T[]; page: number; page_size: number; total: number; pages: number; }

interface City {
  _id: string; name: string; country: string; description?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  image_url?: string; version: number; places?: Place[]; distance_metres?: number;
}

interface Place {
  _id: string; city_id: string; city_name: string; country: string;
  name: string; category: string; address: string; description: string;
  image_url?: string; accessible?: boolean; price_level?: number;
  average_rating: number | null; review_count: number;
  star_distribution: Record<string, number>;
  location?: { type: 'Point'; coordinates: [number, number] };
}

interface Review {
  _id: string; user_id: string; rating: number; comment: string;
  created_at: string; updated_at?: string; replies: Reply[]; likes: { user_id: string }[];
}

interface Reply { _id: string; user_id: string; text: string; created_at: string; }

interface Login { access_token: string; expires_in: number; user: User; }
```

Place summaries and place details share one type; the detail route adds `reviews`.

## Integration guide

1. **Session.** `GET /users/me` on startup restores identity from the token; a failed restore clears the local session. Login stores the token and its expiry in `sessionStorage` for the tab. Logout calls `POST /auth/logout` before clearing local state.
2. **Discovery.** The URL holds the query. `parseFilters` validates it, the debounced form writes back to the URL, and `switchMap` cancels the previous request. The card list keeps its last successful page while a new one loads, and pagination writes the page into the same state so the detail return link can restore it.
3. **Contribution.** A review write loads the individual review and its ETag, then sends `If-Match`. 412 and 409 keep the draft and offer an explicit reload; a successful write refreshes both the review list and the place summary, so the average and count come from the server.
4. **Administration.** The destination desk lists cities and the selected city's places, and sends `PATCH` for changed fields or `PUT` for a full replacement. Every editor captures its ETag when it opens, keeps the draft after a stale response, and offers a reload. The account directory and audit log read `GET /users` and `GET /admin/audit`.

## Coverage evidence

All 42 combinations were observed from Angular pages across three recorded browser suites (baseline, extended and journey). `evidence/api-coverage.json` records the method, path and observation for each; `scripts/audit_api_coverage.py` compares the browser request logs against the CW1 route map and reports 42/42.

| Suite | Scope |
|---|---|
| Baseline | Discovery, detail, review create/edit/delete, ownership, conditional requests, insights, layout and keyboard |
| Extended | Cities, nearby, replies, helpful votes, profile lifecycle, administrator city/place/account/audit |
| Journeys | Catalog pagination, photograph fallback, period labels, range validation, empty-page recovery, return navigation |

## External resources and packages

| Resource | Owner or package | Use |
|---|---|---|
| Angular | @angular/* | Framework, forms, HTTP, dependency injection, router |
| RxJS | rxjs | Request composition, cancellation, shared catalog |
| Vitest and jsdom | vitest, jsdom, @angular/build | Component and HTTP-contract tests |
| Playwright | playwright | Browser acceptance automation |
| axe-core | @axe-core/playwright | Accessibility checks on recorded states |
| Nunito | Vernon Adams, Cyreal, Jacques Le Bailly; SIL Open Font License | Self-hosted rounded typography |
| Unsplash photography | Unsplash License | Six category covers; source URLs and hashes in `public/photos/SOURCES.json` |
| Wikimedia Commons photography | Wikimedia contributors | One licensed photograph per fixture city; author, licence and file page per image in `public/photos/cities/SOURCES.json` |
| Openverse photography | Wikimedia, Flickr and other open collections | Two licensed photographs for every city and place category; 959 files cover 100 cities and bind to 986 of the 1,000 places. Title, creator, licence and source page in `public/photos/places/SOURCES.json` |
| OpenStreetMap | OpenStreetMap contributors | Coordinate link opened in a separate tab |
| Project SVG sprite | Original work | Navigation and task icons |

Runtime dependencies are Angular, RxJS, Vitest, Playwright and axe-core; the interface runs without an API key. Seed data carries map-image URLs inherited from CW1; scenic photographs cover those legacy URLs, and custom saved photo URLs render with a local fallback when the image fails.
