# Alix.php

Reference web frontend for the Alix Lucene servlet. PHP 7.4 or 8.x,
FastRoute 1.x, native PHP templates and reusable CSS/JavaScript. No build step.

## Install

```sh
composer install
```

Composer resolves dependencies for PHP 7.4.33. PHP 7.4 is no longer supported
upstream; use a supported version whenever possible.

Edit `config.php` (existing configurations remain valid):

- `api`: Alix servlet base URL, before the corpus name. It must be accessible
  from both PHP and the browser.
- `mode`: `single` or `multi` (explicit).
- `default`: corpus name for single mode.
- `cacheFile`: writable file outside the web root for the servlet's `/` JSON.
- `cacheTtl`: seconds between metadata refreshes (default 300).
- `domains` (optional): map of corpus names to lists of domain filter values.
- `citationBase` (optional): map of corpus names to canonical document URL
  bases, with trailing slash. Only use this override if document slugs append
  directly to the canonical URL base. Otherwise the application document route
  is used for citations.

For example, the following optional keys can be added to the returned config
array for a Piaget deployment:

```php
'domains' => [
    'piaget' => ['Psychologie', 'Biologie', 'Éducation', 'Logique',
        'Philosophie', 'Épistémologie', 'Sociologie', 'BIE'],
],
'citationBase' => [
    'piaget' => 'https://www.unige.ch/piaget/',
],
```

Without `domains`, no domain filter is displayed. Chronology is displayed only
when the corpus metadata contains numeric `fields.year.min` and `.max`.

The root corpus registry supplies names, labels, counts and optional `docprefix`
(a whitespace-separated list of literal prefixes). It is cached to disk;
concurrent refreshes are serialized with `flock` and stale data is retained
if a refresh fails. Delete `var/cache/bases.json` to refresh immediately.

Apache may use `public/` as document root or serve the project under a
subdirectory using the existing `.htaccess`. No hardcoded installation path.
For the PHP development server, from the project root:

```sh
php -S 127.0.0.1:8000 -t public public/index.php
```

## Routes

| Page | `single` | `multi` |
|---|---|---|
| Corpus directory | — | `/` |
| Corpus welcome | `/` | `/{base}` |
| Search | `/q?q=amour` | `/{base}/q?q=amour` |
| Document matching `docprefix` | `/{doc}` | `/{base}/{doc}` |
| Other document | `/doc/{doc}` | `/{base}/doc/{doc}` |

The browser sends search requests directly to the configured Alix servlet.
PHP supplies `window.ALIX_BASE` from `api` and the selected corpus name.
The browser consumes `results.html` progressively; other endpoints retain their
existing JavaScript response handling. PHP only requests the root corpus registry
and document HTML. Configure CORS on the servlet when the browser accesses it
from a different origin. Only use a trusted servlet: HTML is inserted unescaped.

## Reusing the interface in another application

The shared CSS is loaded in this order:

1. `alix-ui.css`: theme defaults, UI controls, surfaces and typography.
2. `alix-search.css`: search-specific layout and styles.
3. `alix-histo.css`: histogram.
4. Host application's stylesheet (e.g. `alix-layout.css`), loaded last.

The host owns the header, navigation, fonts and other site-specific styles.
Override existing CSS custom properties rather than copying the common rules.
For a fixed header set `--alix-search-padding-top` and `--alix-header-offset`
to its height (a sticky header in the normal flow needs only the offset).
No proprietary fonts or Piaget assets are required by the shared styles.

Include `templates/search-form.php` in the host header and `templates/q.php`
in the page body. They are standalone PHP fragments with optional `$placeholder`
and `$domains` variables; the host must supply the latter if needed.
Load the shared JS with `defer`: `alix-form.js`, `alix-search.js`,
`alix-snipcite.js`. `alix-histo.js` is dynamically imported by `alix-search.js`.
All four JS files must be in the same directory.

Before loading these scripts, set `window.ALIX_BASE` to the corpus API URL,
with a trailing slash (relative or absolute). For an application with a
custom document route, set `window.ALIX_DOCUMENT_URL = slug => ...` to return
its document URL, without the query string or fragment. Search results and
expanded snippets use this callback to adapt relative `href` and `data-href`
attributes. If omitted, those attributes remain untouched.
`window.ALIX_CITATION_BASE` can optionally override the canonical citation URL
base. When neither is provided, citation links resolve against the page URL.
Load `alix-snipcite.js` on full document pages as well if text citation is wanted.

The existing `histo` element ID is accepted for older host templates; the new
shared fragment uses `alix-histo`. The search input name is now `q`, consistent
with the servlet and browser URL parameter.

## Files

- `public/index.php`: routing, search templates and document controller.
- `src/Alix.php`: HTTP client and cached corpus registry.
- `src/functions.php`: subdirectory-aware routing and rendering helpers.
- `templates/`: page layout and reusable search fragments.
- `public/assets/css/`: shared UI/search/histogram and application layout.
- `public/assets/js/`: shared form, search, histogram and citation components.
