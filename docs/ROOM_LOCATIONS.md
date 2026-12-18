# Optional room map locations

Owners can publish without a map pin. City/locality remain required, as before. The owner can capture the current device location once while at the room, or use Choose room on map to search a different address, click/drag a pin, and confirm it. Map selection does not request device GPS. The location is a fixed property pin; the application does not track the owner after selection. Existing listings can be edited, and Remove map location sends both coordinates as null. Editing address text preserves an explicitly selected map pin; the owner can adjust/remove it independently.

Latitude/longitude use the existing nullable MySQL columns and existing paired-coordinate validation. Public/owner property responses now include those nullable coordinates. No schema migration is required. Owner location edits use the existing ownership checks and moderation/reapproval rules. A room without coordinates does not display a fabricated distance or map.

Address search is authenticated GET /api/v1/locations/search?q=...; it returns up to five label/coordinate matches. Reverse lookup uses the existing endpoint. The backend shares a one-request-per-second upstream limit across search/reverse and has bounded 24-hour caches. Searches happen only after a button press, never as autocomplete. Selecting/dragging a pin does not repeatedly geocode; reverse lookup happens on confirmation. The client retries an internally throttled confirmation lookup once after 1.1 seconds. A failed lookup preserves the selected pin and permits manual address entry. GEOCODING_URL can switch the backend provider without source changes. This limiter is for the current single API instance; scaling requires a shared provider limiter.

The searcher can view the saved pin, explicitly request device location for a local Haversine distance calculation, and open external map directions. Viewer coordinates used for that calculation remain in browser memory and are not sent to RoomKhojo or its geocoder. Distances are clearly labelled approximate straight-line kilometres; road travel distance differs. The directions link passes the room destination to Google Maps only when opened.

Map UI uses Leaflet 1.9.4 with OpenStreetMap tiles and visible attribution. NEXT_PUBLIC_MAP_TILE_URL optionally changes tile configuration at frontend build time. Keep provider attribution correct when switching providers. The map is loaded only when the owner opens the picker or a viewer requests Show room on map. GPS is requested only after its button is clicked. Device GPS requires browser permission and HTTPS (or localhost).

Provider references:
- [Leaflet API](https://leafletjs.com/reference-1.9.4.html)
- [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
- [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/)

Checks cover address search validation/cache/shared throttling, coordinate persistence/removal/reapproval in real MySQL, choosing a remote pin without GPS, editing without a pin, map rendering and distance from the viewer's location. Browser tests intercept tile/geocoder requests to avoid sending test traffic to the public services. Existing public, owner, moderation and responsive checks remain in place.


## Explicit map-sharing consent (V12)

Map pins and distance are private by default, including legacy rooms and requests that omit locationShared. GPS/address lookup and choosing a private draft pin do not opt the owner in. The owner must check Share this room map pin publicly and save. Clearing the pin clears consent. The authenticated edit endpoint retains private coordinates for the owner, but public detail, search, saved-room and poster response objects redact coordinates and distance unless location_shared is true. The distance SQL also masks private pins before radius filtering or ordering, preventing location inference through search. The UI additionally rejects absent/false consent even if a stale response includes coordinates. No city/locality-derived map fallback is used.

V12 adds a default-false flag without deleting the owner’s saved pin; existing rooms require a fresh explicit opt-in before displaying their map. Sharing requires a complete valid coordinate pair. MapConsentDatabaseTest covers opt-in, revocation, saved/public DTO redaction and radius membership; browser checks cover legacy responses and the owner control.
