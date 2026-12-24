# Alix PHP

Minimal PHP 7.4+ frontend for the Alix servlet.

## Pages and toolbar

Put public corpus pages in `pages/`, for example `q.php` and `map.php`.
New pages are discovered automatically. Shared fragments and the layout live
in `src/`.

Configure navigation in `config.php` (and `_config.php` for new installations):

```php
'toolbar' => [
    'q' => 'Passages',
    'map' => [
        'label' => 'Carte',
        'title' => 'Carte des cooccurrences lexicales',
    ],
],
```

The array order is the toolbar order. Keys are page names without `.php`.
Missing pages are skipped. Omit a page from the array to hide its link;
its URL remains public. An empty array hides all links. If the setting is
absent, the default is `q` (Passages), then `map` (Carte).

Pages own their corpus requirements, using `$base` metadata (e.g.
`$base['models']`). They may declare `$styles`, `$scripts`, `$formAutosubmit`,
`$formUrl`, `$formAction`, and `$placeholder` before rendering the layout.

## Routing

Single mode uses `/q`, `/map`, etc.; multi mode prefixes them with `/{base}`.
The root and corpus home routes remain unchanged. Public page names use lowercase
ASCII letters, digits and hyphens, starting with a letter. Reserved names
`error`, `base`, `bases`, `doc` and `shortdoc` are not generic pages.
A matching public page takes precedence over a short document identifier.
Use `/doc/{doc}` (with the corpus prefix in multi mode) for ambiguous IDs.
Keep page names distinct from document identifiers, including for client-side
short document links. Unknown pages without a valid document prefix return 404.

Keep direct HTTP access to internal directories, especially `pages/` and `src/`,
blocked in `.htaccess`. The toolbar is not an access-control mechanism.

The shared query parameters `q` and `slop` are retained across navigation.
