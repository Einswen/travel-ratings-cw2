# Application Documentation

## Main workflow

Travel Ratings lets a traveller narrow a synthetic place directory, compare a shortlist and contribute a review through an authenticated account. Public browsing remains available before login. The navigation contains Explore, Compare and Rating insights; account access is always visible.

## Explore

Search matches place names, which include their city in the supplied fixtures. Country, category, minimum rating and step-free access can be combined. Sorting is available by name, mean rating or review count, in either direction. Filters take effect after a short typing delay and reset pagination to page one.

The URL records the active filters. It can be bookmarked or shared, and the detail page's return link reconstructs the same state. Reset filters removes the query state. An empty result offers recovery actions. Pagination uses server totals.

Each place shows category, country, city, name, rating evidence, address, access and price level. The comparison button toggles selection and announces the outcome. A full shortlist retains existing choices and asks the user to remove one before adding another.

The storybook interface presents each listing as a photographic postcard. Photographs provide travel scenery and category covers. Quick choices such as A cosy café and A breath of fresh air select the corresponding category through the same URL-based search state. The photographs and icon sprite are stored locally under public/photos and public/art, and the rounded Nunito font is self-hosted with its SIL Open Font License.

## Compare

Up to three selections persist in browser local storage. The saved values identify records; opening or refreshing the comparison requests their current data. The table compares location, category, average and count, access, price and address. On narrow screens, the labelled table region scrolls horizontally without forcing the whole page to overflow.

An unavailable record is shown individually and can be removed. Clear comparison removes the shortlist. The comparison is a factual juxtaposition, not an invented score or automatically selected winner.

## Place details and reviews

The detail route is `/places/{cityId}/{placeId}`. It presents the description, practical facts, an optional external coordinates link, review distribution and paginated reviews. Contributors are shown as the current user or a stable shortened traveller identifier because the API does not expose public display names in review responses.

Read-only replies are available through native disclosure controls. Review ordering can switch between newest and highest rating. Write a review opens an inline form; signed-out visitors are directed to sign in and returned to the place after authentication.

The review form accepts an integer from one to five and non-empty text up to 2,000 characters. Pending controls prevent duplicate clicks. Editing loads the current representation and version. The server rejects a stale version, and the editor retains the draft with an explicit recovery action. Cancelling a dirty editor or leaving its route asks before discarding changes.

The author or an administrator can delete a review. Inline confirmation identifies that the review and its replies will be removed. The server verifies permission and version. A successful creation, edit or deletion refreshes the review list and place rating summary.

## Rating insights

Select a category, minimum review count and monthly or quarterly trend interval. Rankings show the mean together with the review count and link to the place. A threshold can remove all rankings; the empty state explains how to broaden it.

The chart compares observed-period averages with a three-observed-period rolling average. Missing periods stay absent from the series. The API computes these values; the UI maps them to a fixed one-to-five rating scale. Read the trend data exposes the exact period, review count, mean and rolling mean. Period labels and interval boundaries use UTC.

## Accounts

Registration needs a display name, a username of 3-40 lowercase letters/numbers/underscores and a password of 10-128 characters. Registration creates the account and signs in. Login returns to a validated internal destination. No password is stored by the frontend.

The tab stores its token and expiry in session storage and validates a restored session with the server. The Account route displays verified profile details and signs out through server-side token revocation. Another user's token cannot authorise modification of a contribution whose ID it knows.

## Developer reference

| File / class | Public operations and purpose |
|---|---|
| ApiService | places(filters), place(cityId,placeId), reviews(...), review(...), addReview(...), updateReview(...,etag), deleteReview(...,etag), rankings(...), trends(...). Each returns a finite typed Observable. catalog$ shares catalog metadata. |
| AuthService | restore(), login(), register(), logout(), clear(), token(). Signals expose verified user and session notice. |
| authInterceptor | Restricts credential attachment to the local API and handles protected 401 responses. |
| accountGuard | Redirects an anonymous account-route visit to sign-in with a safe return destination. |
| parseFilters | Converts untrusted route parameters to a bounded typed Filters object. |
| remote | Emits loading, then a ready value or a recoverable error state. |
| errorMessage / isVersionConflict | Translate known HTTP states while distinguishing capacity and version conflicts. |
| SelectionService | has(), toggle(), remove(), clear(); signals expose the ordered bounded shortlist and feedback. |
| ReviewEditor | load(), save(), requestCancel(), hasDraft(); inputs identify the place and optional review; saved/cancelled outputs notify the page. |
| DetailPage | refresh(), canEdit(), openEditor(), prepareDelete(), deleteReview(), canLeave(); coordinates page state and mutation feedback. |
| ExplorePage | URL/form synchronisation, combined query requests, retry, reset and pagination. |
| ComparePage | Per-record fresh reads, selection changes and refresh. |
| InsightsPage | Category/threshold/interval request bundle and chart geometry. |

`models.ts` documents the public representations. `theme.css` owns shared colour, spacing, type, state and responsive styles. `app.routes.ts` owns titles, lazy routes and guards. Standalone imports make each page's template dependencies explicit.

## Runtime and reproducibility

See the project README for exact commands. The API runner and seed use database `travel_ratings_cw2` at MongoDB port 27019. The API is on port 5002 and the frontend on 4200. The CW1 database on port 27018 stays separate. To use a different environment, configure the runner and proxy deliberately and keep the `/api/v1` path contract.

The frontend requires Node.js 24 and its lockfile dependencies. `npm ci`, `npm run build`, `npm run test:ci` and `npm run verify:browser` provide the repeatable workflow. The production preview is a local Node HTTP server, not a hosted deployment. A public deployment would need a production API process, HTTPS, managed secrets and persistent database operations.

## Accessibility and current scope

The implementation provides native labelled forms, field-associated validation, visible focus, a skip link, status feedback, native disclosures, semantic table headers and an exact text equivalent for the chart. The testing summary lists the routes and viewports checked.

The interface covers review contributions, replies, helpful votes, profile editing and account deactivation, plus the administrator destination desk, account directory and audit view. The application runs as a local preview over the CW1 API.

## Troubleshooting

| Symptom | Action |
|---|---|
| Service unavailable | Start MongoDB, then the API runner; confirm `/api/v1/health` on port 5002. |
| Empty directory on first start | Run the non-destructive seed script against the CW2 database. |
| Sign-in fails after API restart | Sign in again; without a configured stable secret, existing tokens expire across restarts. |
| A review changed since opening | Copy the draft if needed, load the latest version explicitly, then apply the intended change. |
| Browser automation lacks Chromium | Run `npx playwright install chromium` from frontend/. |
| Port 4200 is occupied | Run either development server or production preview, not both. |

AI contribution is documented in the Design and Development document and its conversation appendix.

## City journeys and nearby search

Open Cities to search by city name or country, select ordering, and page through destinations. A city opens its own paginated place collection. Nearby search accepts latitude, longitude and radius, then displays cities with kilometre distances and links to their places.

## Discussions and helpful reviews

Open Replies below a review to load its discussion and paginate the replies. Sign in to post a reply or mark a review helpful. Reply owners and administrators can edit or delete replies. The save method chooses a partial update or full text replacement. Review editing also supports both methods. A changed version preserves input and requires reloading the saved representation before retrying. Navigation warns about unsaved reply drafts.

## Profile and account lifecycle

Your account offers an editable display name, sign-out and, for ordinary accounts, deactivation. Deactivation signs out the account and keeps contributions attached to a stable deactivated identity. Administrators have a Destination desk link and cannot deactivate their own administrator account through the existing API.

## Administrator destination desk

Destinations lists cities and the selected city's places. Add or edit with named form fields for names, country/category, description, address, coordinates, image URL, access and price. Save changed fields uses PATCH; replace editable details uses PUT and removes optional fields left blank. Updates retain nested children according to CW1's contract. Delete actions explain cascading removal and require confirmation. Version conflicts retain the form draft and offer Reload saved details.

Accounts lists every account with its role and status; the role selector and the Deactivate/Reactivate action write through `PATCH /users/{user_id}`, guarded by the server against self-change and against removing the last active administrator. Activity shows the paginated audit collection. The desk also displays the current service connection. Server authorization protects these capabilities independently of route guards.

## Photograph sources

Category covers, destination photographs and place photographs are self-hosted under `public/photos`. `SOURCES.json` carries the Unsplash URLs, hashes and licence for the six covers; `cities/SOURCES.json` carries the author, licence and Commons file page for each destination; `places/SOURCES.json` carries the title, creator, licence and source page for each of the 959 place photographs, which cover every city and bind to 986 of the 1,000 places. The bundled images need no runtime image-provider request. A saved custom image URL loads from its configured origin and falls back to the place photograph, then the destination photograph, then the local cover. Nunito is self-hosted under its SIL Open Font License.

## Live filtering

Place filtering updates the results in place. Country, category, rating, access and ordering choices apply immediately; search typing waits 300 ms. While new results load, the current cards remain visible with an Updating places indicator. Filtering and pagination keep the viewport position. The URL retains the meaningful query so results remain shareable and recoverable on refresh. Requests superseded by a later filter are cancelled. A failed update retains the previous results and offers Try again.

## Updated photos, metadata and connected navigation

Saving a custom city/place Photo URL updates the public image. The same place photograph appears in global discovery, city results and place details. Unavailable images fall back to a local travel photograph. The inherited CW1 static-map URLs use scenic covers, with coordinates available through the map link.

Country, city and category options refresh after confirmed changes. Every city metadata page is fetched, including cities after the first 100. Filter-option failures have a retry button. City places now support name, category, minimum/maximum rating, access and ordering. Invalid rating pairs display validation without sending the invalid request. Result pages emptied by deletion recover automatically.

City browse filters, city-place filters and insights filters are encoded in URLs. The detail Back link returns to its specific origin; when opened from a result link, it also restores scroll position and focus. Signing in from a destination or reply returns to the same destination and its origin context. If a destination has been deleted, its error panel includes a return link.

The bigger picture shows all-city totals, category counts and overall visitor ratings from the API. Refresh overview reloads the summary. Daily trend rows show full UTC dates; weeks show their starting date; quarters show Q1–Q4 with year. All categories draws separate category charts. Ranking counts accept whole-number ranges supported by CW1. Invalid dates remain editable with a visible validation message.

## Disposable verification

Run `python cw2/scripts/serve_verification_api.py` from the repository root, then preview with `PORT=4201 API_URL=http://127.0.0.1:5003 npm run preview` from frontend. Run each browser suite with `WEB_URL=http://127.0.0.1:4201`: verify:browser, verify:extended and verify:journeys. Stop the verification API normally afterwards; its runner removes only the clone and records original-database preservation in evidence/verification-isolation.json. Normal browsing still uses port 4200 and API 5002.
