# Application Documentation

## Main workflow

Travel Ratings lets a traveller narrow a synthetic place directory, compare a shortlist and contribute a review through an authenticated account. Public browsing remains available before login. The navigation contains Explore, Compare and Rating insights; account access is always visible.

## Explore

Search matches place names, which include their city in the supplied fixtures. Country, category, minimum rating and step-free access can be combined. Sorting is available by name, mean rating or review count, in either direction. Filters take effect after a short typing delay and reset pagination to page one.

The URL records the active filters. It can be bookmarked or shared, and the detail page's return link reconstructs the same state. Reset filters removes the query state. An empty result offers recovery rather than an empty grid. Pagination uses server totals rather than guessing whether another page exists.

Each place shows category, country, city, name, rating evidence, address, access and price level. The comparison button toggles selection and announces the outcome. A full shortlist retains existing choices and asks the user to remove one before adding another.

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

The chart compares observed-period averages with a three-observed-period rolling average. Missing periods are not invented as zeroes. The API computes these values; the UI maps them to a fixed one-to-five rating scale. Read the trend data exposes the exact period, review count, mean and rolling mean. Period labels and interval boundaries use UTC.

## Accounts

Registration needs a display name, a username of 3-40 lowercase letters/numbers/underscores and a password of 10-128 characters. Registration creates the account and signs in. Login returns to a validated internal destination. No password is stored by the frontend.

The tab stores its token and expiry in session storage and validates a restored session with the server. The Account route displays verified profile details and signs out through server-side token revocation. Another user's token cannot authorise modification of a contribution merely because its ID is known.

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

See the project README for exact commands. The API runner and seed use database `travel_ratings_cw2` at MongoDB port 27019. The API is on port 5002 and the frontend on 4200. Existing CW1 data on port 27018 is not reset. To use a different environment, configure the runner and proxy deliberately and keep the `/api/v1` path contract.

The frontend requires Node.js 24 and its lockfile dependencies. `npm ci`, `npm run build`, `npm run test:ci` and `npm run verify:browser` provide the repeatable workflow. The production preview is a local Node HTTP server, not a hosted deployment. A public deployment would need a production API process, HTTPS, managed secrets and persistent database operations.

## Accessibility and current scope

The implementation provides native labelled forms, field-associated validation, visible focus, a skip link, status feedback, native disclosures, semantic table headers and an exact text equivalent for the chart. The testing summary identifies the exact routes and viewports checked. Automated checks do not replace a full assistive-technology review.

The UI manages review contributions; it reads replies but does not create, edit or delete replies. Account details are read-only. Administrative city/place management, offline writes and public hosting are outside this implementation. Synthetic-fixture access statements and coordinates are visibly described as coursework data.

## Troubleshooting

| Symptom | Action |
|---|---|
| Service unavailable | Start MongoDB, then the API runner; confirm `/api/v1/health` on port 5002. |
| Empty directory on first start | Run the non-destructive seed script against the CW2 database. |
| Sign-in fails after API restart | Sign in again; without a configured stable secret, existing tokens expire across restarts. |
| A review changed since opening | Copy the draft if needed, load the latest version explicitly, then apply the intended change. |
| Browser automation lacks Chromium | Run `npx playwright install chromium` from frontend/. |
| Port 4200 is occupied | Run either development server or production preview, not both. |

AI contribution is documented in the Design and Development document and the repository's AI_USAGE.md. The full conversation appendix is retained in the local assessment package. Generated source code and documents require student review before submission.
