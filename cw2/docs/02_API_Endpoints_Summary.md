# API Endpoints Summary

## Scope and compatibility

The frontend calls the existing Travel Ratings CW1 API through the same-origin prefix `/api/v1`. The development proxy and production-preview proxy forward it to `http://127.0.0.1:5002`. The isolated runner changes configuration, not the endpoint contract. No backend endpoint was added or modified for CW2.

Path abbreviations below: `C` is a city ObjectId, `P` a place ObjectId, `R` a review ObjectId, and `B` means `/cities/{C}/places/{P}`. All paths are relative to `/api/v1`. Identifiers are encoded by the data service.

## Complete CW1 interface coverage

The Flask route registry declares **41 business method/path combinations**, excluding automatic HEAD and OPTIONS. Every one has a domain-specific frontend control or application request. The combined baseline, extended and journey browser evidence observed **41/41** from the Angular pages. `evidence/api-coverage.json` records each result; `scripts/audit_api_coverage.py` compares the request log against the actual CW1 route map.

| Method and path | Frontend use | Parameters / body | Authentication and headers | Browser request |
|---|---|---|---|---|
| GET /admin/audit | Administrator activity history | page, page_size | Administrator | Observed |
| GET /analytics/rankings | Threshold-based rankings | min_reviews, category, city_id, limit | Public | Observed |
| GET /analytics/summary | Live overview totals, category counts, global stars and category catalog | None | Public | Observed |
| GET /analytics/trends | Daily, weekly, monthly or quarterly chart/table | category, city_id, interval, date_from, date_to | Public | Observed |
| POST /auth/login | Sign-in and session | username, password | Public | Observed |
| POST /auth/logout | Server-side token revocation | Empty JSON object | Authenticated | Observed |
| POST /auth/register | Account registration | username, password, display_name | Public | Observed |
| GET /cities | City browser and administrator destination list | name, country, sort, order, page, page_size; POST city fields | GET public; POST administrator | Observed |
| POST /cities | City browser and administrator destination list | name, country, sort, order, page, page_size; POST city fields | GET public; POST administrator | Observed |
| DELETE /cities/<city_id> | City context; versioned city editing and deletion | name, country, description, location, image_url | GET public; mutation administrator; If-Match | Observed |
| GET /cities/<city_id> | City context; versioned city editing and deletion | name, country, description, location, image_url | GET public; mutation administrator; If-Match | Observed |
| PATCH /cities/<city_id> | City context; versioned city editing and deletion | name, country, description, location, image_url | GET public; mutation administrator; If-Match | Observed |
| PUT /cities/<city_id> | City context; versioned city editing and deletion | name, country, description, location, image_url | GET public; mutation administrator; If-Match | Observed |
| GET /cities/<city_id>/places | City-specific collection and add-place form | page, page_size, q, category, min_rating, max_rating, accessible, sort, order; POST place fields | GET public; POST administrator | Observed |
| POST /cities/<city_id>/places | City-specific collection and add-place form | page, page_size, q, category, min_rating, max_rating, accessible, sort, order; POST place fields | GET public; POST administrator | Observed |
| DELETE /cities/<city_id>/places/<place_id> | Place detail/comparison; versioned place editing and deletion | name, category, address, description, location, image_url, accessible, price_level | GET public; mutation administrator; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id> | Place detail/comparison; versioned place editing and deletion | name, category, address, description, location, image_url, accessible, price_level | GET public; mutation administrator; If-Match | Observed |
| PATCH /cities/<city_id>/places/<place_id> | Place detail/comparison; versioned place editing and deletion | name, category, address, description, location, image_url, accessible, price_level | GET public; mutation administrator; If-Match | Observed |
| PUT /cities/<city_id>/places/<place_id> | Place detail/comparison; versioned place editing and deletion | name, category, address, description, location, image_url, accessible, price_level | GET public; mutation administrator; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id>/reviews | Paginated review list and review composer | page, page_size, sort, order; rating, comment | GET public; POST authenticated | Observed |
| POST /cities/<city_id>/places/<place_id>/reviews | Paginated review list and review composer | page, page_size, sort, order; rating, comment | GET public; POST authenticated | Observed |
| DELETE /cities/<city_id>/places/<place_id>/reviews/<review_id> | Read original review version; partial/full edit and delete | rating, comment | GET public; mutation owner/admin; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id>/reviews/<review_id> | Read original review version; partial/full edit and delete | rating, comment | GET public; mutation owner/admin; If-Match | Observed |
| PATCH /cities/<city_id>/places/<place_id>/reviews/<review_id> | Read original review version; partial/full edit and delete | rating, comment | GET public; mutation owner/admin; If-Match | Observed |
| PUT /cities/<city_id>/places/<place_id>/reviews/<review_id> | Read original review version; partial/full edit and delete | rating, comment | GET public; mutation owner/admin; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id>/reviews/<review_id>/likes | Discussion helpful-vote count | page_size=100 | Public | Observed |
| DELETE /cities/<city_id>/places/<place_id>/reviews/<review_id>/likes/me | Mark helpful and remove helpful vote | No editable fields | Authenticated; If-Match | Observed |
| PUT /cities/<city_id>/places/<place_id>/reviews/<review_id>/likes/me | Mark helpful and remove helpful vote | No editable fields | Authenticated; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies | Paginated discussion and reply composer | page, page_size; text | GET public; POST authenticated | Observed |
| POST /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies | Paginated discussion and reply composer | page, page_size; text | GET public; POST authenticated | Observed |
| DELETE /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies/<reply_id> | Read original reply version; partial/full edit and delete | text | GET public; mutation owner/admin; If-Match | Observed |
| GET /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies/<reply_id> | Read original reply version; partial/full edit and delete | text | GET public; mutation owner/admin; If-Match | Observed |
| PATCH /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies/<reply_id> | Read original reply version; partial/full edit and delete | text | GET public; mutation owner/admin; If-Match | Observed |
| PUT /cities/<city_id>/places/<place_id>/reviews/<review_id>/replies/<reply_id> | Read original reply version; partial/full edit and delete | text | GET public; mutation owner/admin; If-Match | Observed |
| GET /cities/nearby | Nearby cities search | longitude, latitude, radius_km, limit | Public | Observed |
| GET /health | Destination desk connection status | None | Administrator UI; endpoint public | Observed |
| GET /places | Combined place discovery | q, country, category, min_rating, max_rating, accessible, sort, order, page, page_size | Public | Observed |
| GET /users | Administrator account directory | page, page_size | Administrator | Observed |
| DELETE /users/me | Session restoration; display-name settings; account deactivation | PATCH display_name; DELETE no body | Authenticated; administrator self-deactivation disabled | Observed |
| GET /users/me | Session restoration; display-name settings; account deactivation | PATCH display_name; DELETE no body | Authenticated; administrator self-deactivation disabled | Observed |
| PATCH /users/me | Session restoration; display-name settings; account deactivation | PATCH display_name; DELETE no body | Authenticated; administrator self-deactivation disabled | Observed |

All backend endpoint implementations remain unchanged from CW1. Partial updates and full replacements are exposed deliberately in review, reply and administrator editors. Account deactivation and cascading destination deletion require explicit confirmation.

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
| Nunito variable font | Vernon Adams, Cyreal, Jacques Le Bailly; SIL Open Font License | Rounded typography, self-hosted under public/fonts with its license |
| Unsplash photography | Unsplash License | Six local travel photographs; exact source URLs and hashes in public/photos/SOURCES.json, terms in LICENSE.md |
| Original local icons | Project SVG sprite | Navigation and task icons; no third-party game assets |

No Auth0, weather, embedded map-image, lorem ipsum or AG Grid service is used. The interface does not require a frontend API key. Seed data includes map-image URLs inherited from CW1. Scenic photographs remain the cover for those legacy URLs; custom saved city/place photo URLs are rendered with an error fallback. No upload endpoint was added.

## Error presentation

400 shows the API validation explanation; 401 requests sign-in; 403 explains the ownership/permission failure; 404 offers a return to discovery; a version conflict preserves edit intent; network and 5xx errors provide an explicit retry action. A failed write never updates the displayed aggregate as though it succeeded.

## Metadata and result recovery

City metadata is fetched with page_size=100 across every page; this is a request-size bound, not a city-count bound. Successful city/place/review mutations invalidate the shared catalog and analytical summary. A failed catalog load exposes a retry action. City-scoped search uses the same supported filter and order parameters as global discovery. The frontend rejects inverted rating/date ranges locally and recovers an out-of-range collection page after concurrent deletion. No CW1 endpoint implementation changed in this revision.
