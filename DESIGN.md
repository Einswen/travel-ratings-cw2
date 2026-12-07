# Travel Ratings design system

## Scene and identity

A traveller plans a quiet escape with a pocket journal open nearby. A fresh moss-green interface and real travel photography make the application feel playful and outdoorsy. The user asked for rounded cartoon-inspired controls while replacing cartoon scenery with photographs.

## Palette and type

Moss controls #486640, green ink #354833, cream surfaces #fffdf4, sage background #f5f6e9 and leaf borders #cdd5b8. Nunito is self-hosted under the SIL Open Font License. Use clear labels, solid-colour text and measured contrast.

## Layout and components

Capsule navigation links Explore, Cities, Compare and Rating insights. Account and administrator links follow identity. Discovery pairs a photographic hero with a notebook filter workspace and postcard result cards. Local category photography, paper tape and small icon stamps supply travel character. Shared controls and surfaces extend to city discovery, discussions, account settings and the destination desk.

The six Unsplash category covers are local assets in cw2/frontend/public/photos, one licensed photograph for each fixture city under public/photos/cities, and two per city-and-category pair under public/photos/places. SOURCES.json preserves exact URLs and hashes for the covers; cities/SOURCES.json records author, licence and file page for every destination image; places/SOURCES.json records title, creator, licence and source page for 943 place photographs across 98 cities, bound to 954 places. LICENSE.md records the usage terms. Images are category and destination covers rather than verified images of each fixture listing. Product pages omit coursework and synthetic-data banners; documentation records provenance.

## Workflow and accessibility

Use named forms and inline editing with loading, pending, empty, error and successful states. Preserve drafts after failed saves. Original ETags protect review/reply/destination edits. PATCH saves changed fields; PUT replaces editable details. Deletion and account deactivation require confirmation. Route guards and server authorization protect administrator controls.

Mobile layouts stack filters and panels. Wide semantic tables scroll inside labelled regions. Keyboard skip navigation, focus outlines, labelled controls and reduced-motion support remain part of the shared system.

Discovery filtering retains the current cards and viewport while fetching a new result. A small progress status and a brief opacity transition communicate pending state. Select controls react immediately; text search uses a 300 ms debounce. Requests superseded by a newer query are cancelled.

Saved custom city/place photographs render on public cards/details with local scenic fallback. Global and city-scoped discovery share labelled filters. A revision-based catalog fetches every metadata page and refreshes after mutations. Return navigation restores list scroll and focus; sign-in retains the detail origin chain. Insights expose real aggregate summaries, precise UTC period labels and separate category series.
