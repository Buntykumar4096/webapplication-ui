# Digital To-Let posters and permanent room pages

Owner flow: immediately after a successful listing, choose **Generate To-Let Poster**. The same action is available on every room in **My rooms**. The tool retrieves the owner's latest saved room details before each export and offers A4/A5, color/ink-saving monochrome, PDF, PNG, an isolated print layout, native image sharing and a WhatsApp room-link handoff. A browser without native file sharing downloads the PNG so the owner can attach it manually.

## URLs and migration

Every listing uses its existing immutable MySQL property ID: `/rooms/{id}`. QR payloads add `?via=qr`; ordinary shared links omit it. URLs never include rent, locality, owner name or editable slugs. Never recycle IDs during database migration.

Set `NEXT_PUBLIC_SITE_URL` to the canonical public HTTPS origin at frontend build time, in production and preview environments. Local development defaults to the browser origin. Only HTTP(S) origins are accepted. The poster's printed brand is Kamrawala.com; the QR resolves to the real configured website, not an unconnected marketing domain.

For VPS migration, preserve the same public domain and `/rooms/{id}` route and restore the original database IDs. If changing domains, retain the old domain with permanent redirects for existing printed QR links. Rebuild with the new canonical origin for newly generated posters. Existing paper QR codes cannot rewrite themselves. The existing API_ORIGIN controls the backend proxy independently.

## Public visibility and availability

New rooms publish immediately; edits remain public without mandatory administrator approval. V11 releases active legacy PENDING_REVIEW listings and changes the default to APPROVED. Explicit REJECTED/UNPUBLISHED restrictions remain in place through owner edits. Moderation controls remain available for complaints or abuse.

A public room page fetches fresh eligible details without requiring login. Approved BOOKED rooms remain readable via their permanent link with their current price and Booked / Unavailable status, but are excluded from search. Rejected, unpublished, deleted, inactive rooms and rooms belonging to blocked owners do not expose public room details or photos. Owner previews use authenticated image requests. Phone access still respects the existing account/owner-consent rules. Public details/images use no-store responses. Room state refreshes when the visitor returns to the tab.

## Generation and printing

One runtime dependency: MIT-licensed qrcode-generator 2.0.4, bundled locally; no QR generation HTTP request or external QR API. Native browser canvas generates approximately 300 DPI graphics at A4 2480×3508 and A5 1748×2480. QR modules are drawn at integer pixel boundaries in pure black on white, with H correction and at least four clear modules around the code. QR area is about 50 mm or larger on A5 and larger on A4. No logo is embedded inside the QR.

PDF export builds a valid one-page PDF containing the high-quality raster poster. Hindi typography is rendered with a locally bundled Noto Sans Devanagari font (SIL OFL; license in public/fonts). Thus PDF viewers require no installed Hindi font. PDF text is raster artwork rather than selectable text. PNG uses the same canvas. Printing uses its own correctly sized iframe with no application navigation or dark theme.

Posters and QR images are never uploaded, written to MySQL, Cloudinary or server storage. Only the owner's requested browser downloads persist. Static logo/font assets are reused. Blob URLs, temporary canvases and the print frame are released after use. No PDF framework or rendering infrastructure was added.

## QR analytics

V10 adds `property_qr_visits` with only property ID, UTC date and aggregate visit count. No IP, user ID, user agent, fingerprint or analytics identifier is stored. Counts are approximate visits, not verified unique people. The browser deduplicates per room/day within sessionStorage and respects Do Not Track / Global Privacy Control. Analytics failure never prevents opening a room. Events count only after eligible room details load from a QR-origin URL. Normal links do not count. The anonymous mutation requires the application's existing request header; only the owner can fetch totals/last-30-day counts. Hidden rooms cannot receive events.

## Validation

- PropertyPosterDatabaseTest: real local MySQL/Flyway, immediate publication, immutable IDs after edits, booked pages, rejected/unpublished/deleted/blocked visibility, owner-only poster data, authenticated/private photos and aggregate analytics. Transaction rollback cleans fixtures.
- PropertyPosterSecurityTest: public event endpoint does not grant owner data access, and mutation header protection remains enabled.
- Browser posters.spec.ts: A4/A5 × color/monochrome, real PNG and PDF downloads, physical PDF page boxes and xref offsets, independent jsQR decoding from PNG and PDF-embedded JPEG after downsampling, anonymous routes, current pricing/booked state, visit deduplication/privacy, sharing fallback, printing, and the immediate post-create poster action.
- Existing discovery, owner editing/gallery, search filters and responsive tests remain part of validation. jsQR is a development-only independent decoder, not shipped in application bundles.

Upstream: https://github.com/kazuhikoarase/qrcode-generator/tree/master/js and https://github.com/google/fonts/tree/main/ofl/notosansdevanagari .

## Half-page printing and eligibility highlights

Choose **A4 - 2 half-page posters** to download or print one 210 x 297 mm sheet containing two landscape copies, each 210 x 148.5 mm. A dotted middle cut line separates them. Both copies have their own identical permanent QR, with its quiet zone preserved. A4 and A5 single-poster exports remain available. Poster exports no longer show rent; scanning shows current listing details.

Owners can select girls/boys/family/bachelor highlights for the poster independently. A saved custom listing highlight is also available. These selections are used only for the generated poster and are never stored as poster images. PNG, PDF and direct print use the same layout.
