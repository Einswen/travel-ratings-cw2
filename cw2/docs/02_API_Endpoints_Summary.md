# API Endpoints Summary

## Scope and compatibility

The frontend calls the existing Travel Ratings CW1 API through the same-origin prefix `/api/v1`. The development proxy and production-preview proxy forward it to `http://127.0.0.1:5002`. The isolated runner changes configuration, not the endpoint contract. No backend endpoint was added or modified for CW2.

Path abbreviations below: `C` is a city ObjectId, `P` a place ObjectId, `R` a review ObjectId, and `B` means `/cities/{C}/places/{P}`. All paths are relative to `/api/v1`. Identifiers are encoded by the data service.

## Endpoints actually used by the application

| Method and path | Frontend use | Parameters / body | Authentication and headers | CW1 change |
|---|---|---|---|---|
| GET /cities | Country options and catalog | page_size=100 | Public | None |
| GET /analytics/summary | Category options | None | Public | None |
| GET /places | Combined discovery and pagination | q, country, category, min_rating, accessible, sort, order, page, page_size=12 | Public | None |
| GET /cities/{C} | Detail and comparison city context | Path city ID | Public | None |
| GET B | Place detail and current comparison values | Path city/place IDs | Public; response includes ETag | None |
| GET B/reviews | Review list, six per page | page, page_size=6, sort=date or rating, order=desc | Public | None |
| GET B/reviews/{R} | Read the representation and version for edit/delete | Path identifiers | Public; reads response ETag | None |
| POST B/reviews | Publish a review | JSON integer rating 1-5; comment 1-2000 trimmed characters | Bearer token; JSON | None |
| PUT B/reviews/{R} | Replace editable review fields | JSON rating and comment | Bearer token, If-Match from editor read; owner/admin | None |
| DELETE B/reviews/{R} | Delete review and nested replies | No body | Bearer token, If-Match from confirmation read; owner/admin | None |
| GET /analytics/rankings | Ranking with review-count threshold | min_reviews, category, limit=10 | Public | None |
| GET /analytics/trends | Rating and rolling-average series | category, interval=month or quarter | Public | None |
| POST /auth/register | Create account | username, password, display_name | Public; JSON | None |
| POST /auth/login | Obtain JWT and profile | username, password | Public; JSON | None |
| POST /auth/logout | Revoke current JWT | Empty JSON object | Bearer token | None |
| GET /users/me | Validate saved session and restore profile | None | Bearer token | None |

The complete UI contract above contains 16 method/path combinations. Optional backend capabilities not used by this frontend are not presented as implemented UI features. Review replies are read from the review representation; the UI does not call a reply mutation endpoint.

## Data transfer

List responses use `{ data, page, page_size, total, pages }`. Resource IDs and timestamps are strings. Typed frontend interfaces distinguish place summaries, reviews, catalog metadata, rankings and trends. Angular's HTTP client serialises JSON bodies and query parameters; no password, JWT or secret is placed in a URL.

Authentication uses `Authorization: Bearer <token>`. The interceptor only attaches credentials to `/api/v1/` requests. Session expiry and a protected 401 clear local identity. Server checks remain authoritative even when an edit/delete control is hidden.

Individual review GET responses expose a strong ETag. PUT and DELETE use the original ETag in `If-Match`. A stale representation returns 412; concurrent document replacement can return 409. The editor keeps its draft and requires an explicit reload for a version conflict. Non-version 409 responses, such as capacity limits, retain their specific server explanation.

## External resources and packages

| Resource | Owner / package | Actual use |
|---|---|---|
| Angular | @angular/* | Application framework, forms, HTTP, dependency injection and router |
| RxJS | rxjs | Observable request composition, cancellation and shared metadata |
| Vitest and jsdom | vitest, jsdom, @angular/build | Component and HTTP-contract test environment |
| Playwright | playwright | Real-browser acceptance automation |
| axe-core integration | @axe-core/playwright | Automated accessibility checks on recorded states |
| OpenStreetMap webpage | OpenStreetMap contributors | Optional external link to the listed coordinates; not embedded and not required for app operation |

No Auth0, weather, map-image, lorem ipsum or AG Grid service is used. The interface does not require a frontend API key. Seed data includes map-image URLs inherited from CW1, but this frontend does not fetch or display those images.

## Error presentation

400 shows the API validation explanation; 401 requests sign-in; 403 explains the ownership/permission failure; 404 offers a return to discovery; a version conflict preserves edit intent; network and 5xx errors provide an explicit retry action. A failed write never updates the displayed aggregate as though it succeeded.
