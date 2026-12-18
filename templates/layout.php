<?php
use function Oeuvres\Alix\appPath;
use function Oeuvres\Alix\templateAvailable;
use const Oeuvres\Alix\SHARED_PARAMS;

$assets = appPath() . '/assets/';
$themeCss = ($baseKey ?? 'alix') . '-theme.css';
if (!file_exists(dirname(__DIR__) . '/assets/css/' . $themeCss)) $themeCss = 'alix-theme.css';
$corpus = isset($baseKey, $base);
$multi = ($mode ?? '') === 'multi';
$toolbar = $toolbar ?? [];
$activePage = $activePage ?? null;
$formAction = $formAction ?? ($corpus ? $link($mode, $baseKey, '/' . ($activePage ?? 'q')) : '');
$formAutosubmit = $formAutosubmit ?? false;
$formUrl = $formUrl ?? $formAutosubmit;
$scripts = array_unique(array_merge(['alix-form.js'], $scripts));
$json = static fn ($value): string => json_encode($value, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $e($title) ?></title>
  <!-- Restore the theme before loading styles to avoid a flash. -->
  <script src="<?= $e($assets) ?>js/alix-theme.js"></script>
  <?php foreach ($styles as $style): ?>
  <link rel="stylesheet" href="<?= $e($assets . 'css/' . $style) ?>">
  <?php endforeach; ?>
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-layout.css">
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-theme.css">
  <?php if ($themeCss !== 'alix-theme.css'): ?>
  <link rel="stylesheet" href="<?= $e($assets . 'css/' . $themeCss) ?>">
  <?php endif; ?>

  <?php if ($corpus): ?>
  <script>
    window.ALIX_BASE = <?= $json($apiBase) ?>;
    window.ALIX_CITATION_BASE = <?= $json($citationBase ?? null) ?>;
    window.ALIX_DOCUMENT_URL = function (slug) {
      const base = <?= $json(rtrim($link($mode, $baseKey), '/')) ?>;
      const prefixes = <?= $json($docPrefixes) ?>;
      const short = prefixes.some(prefix => slug.startsWith(prefix) && slug.length > prefix.length);
      return base + (short ? '/' : '/doc/') + encodeURIComponent(slug);
    };
  </script>
  <?php endif; ?>
  <?php foreach ($scripts as $script): ?>
  <script defer src="<?= $e($assets . 'js/' . $script) ?>"></script>
  <?php endforeach; ?>
</head>
<body>
  <header id="app-header" data-shared-params="<?= $e(implode(' ', SHARED_PARAMS)) ?>">
    <div class="app-nav">
      <?php if ($multi && isset($bases)): ?>
      <select id="app-corpus" aria-label="Corpus" title="Corpus" data-alix-corpus>
        <option value="<?= $e(appPath() . '/') ?>"<?= !$corpus ? ' selected' : '' ?>>Alix — Accueil</option>
        <?php foreach ($bases as $key => $info): ?>
        <?php
        $destination = $activePage;
        ?>
        <option value="<?= $e($link($mode, $key, $destination === null ? '' : '/' . $destination)) ?>"<?= ($baseKey ?? null) === $key ? ' selected' : '' ?>><?= $e((string) ($info['label'] ?? $key)) ?></option>
        <?php endforeach; ?>
      </select>
      <?php elseif ($corpus): ?>
      <a class="app-corpus" data-alix-nav href="<?= $e($link($mode, $baseKey) . $sharedQuery) ?>"><?= $e($title) ?></a>
      <?php else: ?>
      <a class="app-corpus" href="<?= $e(appPath() . '/') ?>">Alix</a>
      <?php endif; ?>
      <?php if ($corpus): ?>
      <nav class="app-tools" aria-label="Outils">
        <?php foreach ($toolbar as $name => $item): ?>
        <?php
        if (!is_string($name) || !templateAvailable($name)) continue;
        $label = is_array($item) ? ($item['label'] ?? $name) : $item;
        $tooltip = is_array($item) ? ($item['title'] ?? null) : null;
        ?>
        <a data-alix-nav href="<?= $e($link($mode, $baseKey, '/' . $name) . $sharedQuery) ?>"<?= $activePage === $name ? ' aria-current="page"' : '' ?><?= is_string($tooltip) ? ' title="' . $e($tooltip) . '"' : '' ?>><?= $e((string) $label) ?></a>
        <?php endforeach; ?>
      </nav>
      <?php endif; ?>
    </div>
    <div class="app-query">
    <?php if ($corpus): ?>
      <form id="alix-form" class="searchfield" name="alix" method="get" action="<?= $e($formAction) ?>"<?= $formUrl ? ' data-url' : '' ?><?= $formAutosubmit ? ' data-autosubmit' : '' ?>>
        <input name="q" type="search" id="alix-q" aria-label="Recherche" placeholder="<?= $e($placeholder ?? 'Rechercher…') ?>" value="<?= $e(is_string($_GET['q'] ?? null) ? $_GET['q'] : '') ?>" autocomplete="off" autocapitalize="none" spellcheck="true" />
        <button id="alix-reset" class="reset" type="reset" title="Effacer la recherche" aria-label="Effacer la recherche">
          <svg class="icon icon-cross" aria-hidden="true" viewBox="0 0 24 24">
            <path d="m19 6-1-1-6 6-6-6-1 1 6 6-6 6 1 1 6-6 6 6 1-1-6-6z" />
          </svg>
        </button>
      </form>
      <button id="alix-submit" type="submit" form="alix-form" title="Rechercher" aria-label="Rechercher">
        <svg class="icon icon-search" aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </button>
    <?php endif; ?>
      <button id="alix-theme-toggle" type="button" aria-label="Mode sombre" aria-pressed="false" title="Passer au thème sombre" hidden>
        <svg class="icon icon-moon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z" />
        </svg>
        <svg class="icon icon-sun" aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </svg>
      </button>
    </div>
  </header>
  <main id="app-main" class="app-page <?= $e($template) ?><?= $activePage !== null ? ' tool-page' : '' ?>">
    <?= $content ?>
  </main>
</body>
</html>
