# Compass staging files

This is not part of the active tools migration patch. The existing map client
`assets/js/alix-map.js` is missing from the PHP repository and was not provided.
Do not install `tools/compass.php` until that client is adapted and present.

The template uses the servlet's default-first `models` JSON array, the shared
form, and `@requires models`. It preserves the original map container IDs.
The stylesheet is adapted from the previously supplied `alix-map.css`, with
selectors scoped to Compass and colors bound to the existing theme tokens.

The missing client must be checked for direct `ALIX_BASE + 'compass.json'`
requests, form-owned parameter serialization (not all page URL parameters),
initial rendering and the `urlchange` event. No new visualization code has
been substituted for it.
