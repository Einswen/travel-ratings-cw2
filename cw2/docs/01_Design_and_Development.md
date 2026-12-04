# Travel Ratings: preserving intent from discovery to contribution

## Design argument

Travel Ratings connects three decisions that are often separated in a directory: finding a suitable place, judging the evidence behind its rating, and contributing an experience without losing work. The Angular frontend keeps these decisions in a continuous workflow. Search parameters survive a return from a place page, a shortlist becomes a live comparison, and review edits carry the version that the user actually read.

The application combines a playful travel-journal interface with self-hosted travel photography. Moss-green controls, rounded typography, cream surfaces and postcard framing connect public discovery, conversations, account settings and destination management. The scene and category photographs provide travel atmosphere; exact sources and licence terms are preserved with the local assets. Coursework provenance and AI contribution are documented here rather than displayed as banners inside the product. The data remains the unchanged CW1 fixture dataset.

## User tasks and contribution

The discovery workspace combines name search, country, category, minimum rating, access, ordering and server-side pagination. A user can move to a detail page and return to the same query. A comparison holds up to three place identities and reloads their current representations rather than treating previously displayed values as permanently current.

Photographic category shortcuts update the same reactive-form control and URL state as the native category selector. They offer a playful entry point into an existing, tested search mechanism without introducing a parallel filtering implementation.

The detail page connects rating evidence to contribution. A distribution of one- to five-star reviews sits beside the average and count. Signed-in users can publish and update reviews, contribute replies, edit or delete their own replies, and mark reviews helpful. Replies expose paginated collections and individual versioned resources. The server independently enforces ownership. The interface uses the same error vocabulary for a failed request while preserving an editable draft when a write does not succeed.

The insights route adds two ways to question an average: a minimum-review threshold for rankings and a period-by-period rating trend. Its rolling series is described precisely as the mean of the latest three observed period averages. It is not presented as a review-weighted or predictive measure. A table exposes the exact values behind the chart.

## Architecture

The frontend uses standalone Angular components, strict TypeScript, reactive forms, signals and RxJS Observables. Pages are lazy-loaded through the Angular Router. The main application shell owns navigation and identity context; it does not perform domain HTTP work.

| Layer | Responsibility | Principal files |
|---|---|---|
| API boundary | Typed requests, parameters, HTTP methods and version headers | core/api.service.ts, core/models.ts |
| Session boundary | Restore identity, login, registration, revocation and authenticated requests | core/auth.service.ts |
| Navigation state | Canonicalise query parameters and preserve discovery context | core/filters.ts, pages/explore.ts |
| Comparison state | Validate and persist up to three record identities | core/selection.service.ts |
| Remote presentation | Loading, ready and recoverable error states | core/remote.ts |
| Review transaction | Validation, draft, original ETag and conflict recovery | shared/review-editor.ts |
| Task pages | Discovery, detail, comparison, insights and account interaction | pages/ |

The browser sends relative `/api/v1/` requests. Both development and production-preview servers proxy that path to the CW1 API. This keeps browser requests on the frontend origin and avoids changing the existing backend to add broad CORS permissions. The backend runner selects a separate database and port; endpoint implementations remain the CW1 implementations.

## Discovery state and request ordering

The URL is the authoritative discovery state. `parseFilters` accepts a bounded query string, known sort and access values, a valid rating, and a positive bounded page number. It rejects unsupported values before they reach the API. This makes a bookmark, browser refresh and back navigation reconstruct the same request.

The API's naive datetime strings represent UTC. The data service adds an explicit UTC suffix before browser formatting, preserving period boundaries independently of the reviewer's local timezone. The browser acceptance run uses Asia/Shanghai and verifies the first trend period remains January 2026.

Reactive-form changes are debounced for 300 milliseconds, then written to the URL with page one. The route stream parses the URL, synchronises the form without re-emitting, and uses `switchMap` to request results. A later search unsubscribes the older request. The corresponding `HttpClient` cancellation prevents a late response from replacing a newer result in the page.

Pagination writes a new page into the same URL state. Returning from a detail page uses a parsed Angular `UrlTree`, preserving the query as query parameters. A plain route-command string would encode a question mark as part of a path; the browser acceptance flow specifically exercises this boundary.

An alternative is to keep all state inside a page component. That is compact but loses context when a route is recreated. A global state library could provide history and effects, but the state volume here is small: one query, one session and at most three selected identities. Router state and focused services provide these behaviours without a second application-wide framework.

## Comparison data structure

The shortlist is an array of `{ cityId, placeId, name }` objects. Browser storage is untrusted input: the reader checks object shape, ObjectId format, name length, uniqueness and the three-place bound. Names are presentation hints; the comparison page requests fresh place records for actual values.

Membership and removal use linear scans. With a hard limit of three, this is bounded work with clear ordering. A `Map` or indexed store would add machinery without a meaningful performance gain. The reader also tracks duplicate IDs with a `Set` while validating stored input.

The comparison page combines the selection stream with an explicit refresh action, then fetches each selected record. A missing place produces a per-place error and a removal action while other places remain usable. This isolates a deleted or unavailable record from the rest of the shortlist.

## Authentication and ownership

Login obtains an expiring JWT and user profile. The token and expiry are stored in `sessionStorage` for this tab; identity is restored with `GET /users/me`, not trusted from a stored role or username. An interceptor attaches a Bearer header only to the application's relative API prefix. Credentials are not attached to arbitrary external URLs.

The account route has a navigation guard. Review buttons follow the current user identity and administrator role, while the backend performs the authoritative ownership check on every write. A protected 401 clears local identity and credentials. Logout calls the server revocation endpoint before clearing the local session. A failed revocation request remains visible instead of falsely claiming that server logout succeeded.

The post-login destination is restricted to an internal path. Protocol-relative, external and backslash-containing destinations are rejected. The interface supports public discovery while protecting contribution, so authentication is placed at the point where a user needs it.

The storage choice supports the existing Bearer-token API and tab-scoped sessions. An HttpOnly cookie design would reduce JavaScript access to credentials but would require a different server authentication and CSRF arrangement. This implementation does not claim that browser storage is an XSS security boundary. Angular text binding is used for contribution content; review HTML is not rendered through `innerHTML`.

## Version-aware review editing

An edit begins by fetching the individual review with its ETag. The editor stores that ETag alongside the representation loaded into the form. PUT sends the original ETag as `If-Match`. A fresh GET immediately before saving would defeat the user's read-version boundary and could overwrite changes the user never saw, so the editor deliberately does not do that.

On a 412 or an explicit concurrent-change 409, the draft remains in the form and saving is blocked. Loading the latest version is an explicit action with a discard warning. This separates recovering the server state from silently overwriting either the user's draft or another writer's contribution. A capacity 409 is shown as a capacity message rather than mislabelled as a stale edit.

Review sorting and pagination are disabled while the editor is open, so changing the list cannot unmount an unsaved draft. Navigation away from a dirty editor requires confirmation.

Deletion reads a version before showing inline confirmation, then sends DELETE with that version. Successful mutations refresh both review results and the place summary. The aggregate count and mean therefore come from the backend again, avoiding a separate client implementation of the rating calculation.

The backend's ETag is based on the parent city version. A change elsewhere in the same city can therefore reject an edit. This is a deliberate integration consequence of reusing the existing API: conservative conflict detection protects the read representation, while the interface explains how to reopen it. A review-specific version would reduce false conflicts but requires a backend contract change.

## Validation, accessibility and responsive behaviour

Reactive forms enforce username and password limits, rating bounds and non-empty trimmed review text. Pending controls prevent repeated clicks from creating duplicate writes. Network failures return to a usable error state rather than terminating the page's route stream. A route-leave guard warns before discarding a dirty review.

Native inputs, selects, fieldsets, details disclosures, tables and meter elements provide familiar keyboard behaviour. Form labels remain visible; validation text is associated with its field. Loading and request feedback use status announcements. A skip link reaches the main landmark, focus styling remains visible, and reduced-motion rules stop decorative loading animation.

Layouts change structurally across desktop, tablet and phone widths. Comparison remains a semantic table inside a labelled scroll region. The rating chart has an accessible title, description and an exact data table. Automated accessibility results and viewport checks are recorded in the Testing Summary; they support the tested states and do not constitute a WCAG certification.

## Algorithms and computational responsibility

| Operation | Frontend mechanism | Cost or constraint | Reason |
|---|---|---|---|
| URL validation | Bounded field parsing and allowlists | Linear in bounded input length | Canonical requests and predictable navigation |
| Search updates | Debounce then switchMap | One active result subscription | Reduce redundant typing requests and stale results |
| Country options | Set of countries from cached city metadata | O(n), current fixture n=100 | Distinct options without a second endpoint |
| Comparison | Ordered array, validation Set, concurrent reads | At most 3 selections | Simple predictable limits and fresh data |
| Trend geometry | Map observed ratings to chart coordinates | O(p) observed periods | Chart values remain traceable to API rows |
| Review writes | Original-version If-Match | One mutation plus refresh reads | Protect the representation the user edited |

Filtering, pagination counts, average ratings, distributions, rankings and rolling aggregates are computed by the existing API. The frontend's contribution is how it requests, combines, presents and protects those results. It does not claim the backend aggregation algorithms as newly implemented CW2 frontend code.

Metadata uses a shared replayed request so page consumers reuse the city/category catalog. Search results are not globally cached: review writes can change ratings, ordering and counts. `forkJoin` combines finite reads where a page needs a complete bundle; `switchMap` replaces obsolete query work. A short-lived HTTP cache with invalidation could be added for heavier use, but fresh result requests keep the current consistency model explicit.

## Evidence and assessment mapping

Use of Angular is demonstrated through standalone composition, built-in template control flow, binding, reactive forms, dependency injection, routing, typed HTTP and signals bridged to RxJS. Structure is demonstrated through distinct state and API responsibilities and lazy routes. Back-end communication is demonstrated through working GET, POST, PUT and DELETE, combined query parameters, Bearer authentication and version headers. Usability is demonstrated through a complete discovery-to-contribution task, comparison, rating evidence and recoverable states.

The automated tests target the mechanisms carrying these claims: request contracts, identity restoration, malformed state, version-aware editing and real browser lifecycle operations. The Testing Summary links each result to its evidence. This document claims those implemented behaviours; a final awarded mark remains the examiner's judgement against the complete module rubric and FE18 baseline.

## AI contribution and student review

OpenAI Codex was used to interpret the requirements, inspect the existing API, scaffold and implement the Angular frontend, write automated checks, and prepare these documents. AI assistance is substantial and includes generated code, documentation and debugging. The user selected the application's task focus and bright travel-oriented direction. No passage here claims that the student independently authored the generated implementation or has already demonstrated independent understanding.

The AI conversation appendix is retained in the local assessment package, separately from this public repository. It records user prompts and visible assistant responses from the working chat. The student should preserve the full original chat and include any other CW2 sessions used later. Before submission, the student must review the code, test results, design reasoning, personal details and self-assessment, and be able to explain the most complex implementation in their own words. Video preparation is intentionally deferred by the user.

## Complete CW1 capability coverage

The implementation now surfaces all 41 business method/path combinations declared by the CW1 Flask application, excluding protocol-generated HEAD and OPTIONS. City discovery supports filters, pagination, city-specific place collections and coordinate-based nearby search. Account settings update display names and deactivate ordinary accounts. The administrator destination desk creates, updates and deletes cities and places, lists accounts and exposes paginated audit activity and service health.

City and place editors distinguish partial PATCH updates from complete PUT replacement. PATCH submits changed fields. PUT replaces editable details while the existing API retains nested resources. Each editor captures its ETag when opened, keeps the draft after a stale response and offers an explicit reload. Administrative routes require a validated administrator identity; the server remains authoritative for every protected request.

Review discussion has its own local state, pending guard, validated text and draft protection. Likes read the current review immediately before the request and use that representation's ETag. Reply and destination mutations refresh their respective collections after confirmed success. These are domain controls connected to the existing API, not a generic endpoint console.

## References

1. COM661 CW2 Specification, 2026-2027, pp.1-6, supplied course PDF. Requirements, rubric, API reuse and AI guidance.
2. CW2 Self-Assessment Grid, Sheet1, supplied course workbook. Assessment dimensions and weightings.
3. CW2 Submission Guide, Panopto recording, course Blackboard. Supporting-document and self-assessment presentation.
4. Angular documentation: https://angular.dev/guide/forms/reactive-forms, https://angular.dev/guide/http, https://angular.dev/guide/routing.
5. RxJS switchMap documentation: https://rxjs.dev/api/operators/switchMap.
6. MDN If-Match documentation: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match.
7. Existing Travel Ratings CW1 source: travel_api/auth.py, common.py, resources.py and queries.py. Backend contract reused without endpoint changes.

References 4-6 identify the relevant framework/protocol documentation. Implementation claims are supported by the local code and recorded tests, not by claiming that every linked reference was independently reviewed in this session.

## In-place discovery updates

Discovery retains the last successful page together with its query while a replacement request is pending. A small live status announces the update and the existing result region stays in the document; pending results are inert so a traveller cannot open a stale match as if it belonged to the new query. A failed request retains the last results and offers a retry.

Filter navigation sets Angular's per-navigation scroll option to manual, preserving viewport position without changing normal route and history scrolling. Default-valued query parameters are omitted. Selects and category shortcuts update immediately; typed search is debounced for 300 ms. switchMap cancels obsolete requests, and identical canonical query states do not trigger duplicate loads. Keyed cards retain their DOM nodes when a place remains in the result set.

A delayed-network browser regression verifies the same document, header and first card survive a pending request, the selector keeps focus, the viewport position stays stable, and a newer query wins over an obsolete delayed request.

## Complete discovery and insight journeys

A shared place-filter component drives both global discovery and the city-scoped collection. Every query remains in the URL, including its origin chain. Detail return links restore a bounded in-memory snapshot of scroll position and the selected focusable result link only after router navigation and list rendering complete. Sign-in links retain the full detail URL, so signing in returns to the selected destination with its city and filter context.

Catalog metadata uses a revision stream. Each revision reads every city page, within CW1's page-size limit, together with the aggregate summary; active consumers share the result. Confirmed city/place/review writes invalidate that revision. Errors remain in the stream as recoverable states and an explicit retry starts another revision. This connects administrator changes to public country, category and city options and to real aggregate counts without assuming that 100 cities is a dataset limit.

The image directive renders valid saved photograph URLs and falls back to a local category photograph after a failed load. CW1's inherited static-map image URLs remain scenery covers in this frontend; map access continues through the coordinate link. This preserves the user's photographic visual direction and gives newly saved custom photographs an observable effect on public cards and place details.

The insights overview exposes city/place/review totals, category counts and global star distribution directly from analytics/summary. Each category has an independent trend series when All categories is selected. Period labels distinguish exact days, week start dates, months and quarters, all in UTC. Chart x coordinates use elapsed time rather than evenly spacing unequal time gaps. A semantic table exposes the same category, precise period and values.

Form-level rating/date range checks prevent invalid paired ranges reaching the API. If a saved result page has disappeared after deletion, the service reloads the last available page; a wholly empty result canonicalises to page one. Review and reply drafts block conflicting actions before another workflow destroys their component. All database writes in the verification run use a disposable clone; hashes and counts establish that the live dataset remained unchanged.
