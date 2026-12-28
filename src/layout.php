<?php
/** @var \Oeuvres\Alix\View $view */
$assets = $view->homeUrl . 'assets/';
$corpus = $view->page !== 'error' && isset($view->baseKey, $view->base);
$themeCss = ($corpus ? $view->baseKey : 'alix') . '-theme.css';
if (!file_exists(dirname(__DIR__) . '/assets/css/' . $themeCss)) $themeCss = 'alix-theme.css';
$multi = $view->mode === 'multi';
$formAction = $view->formAction ?? ($corpus ? rtrim($view->corpusUrl, '/') . '/' . ($view->activePage ?? 'q') : '');
$formAutosubmit = $view->formAutosubmit;
$formUrl = $view->formUrl ?? $formAutosubmit;
$scripts = array_unique(array_merge(['alix-controls.js'], $view->scripts));
$json = static fn ($value): string => json_encode($value, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $view->e($view->title) ?></title>
  <script src="<?= $view->e($assets) ?>js/alix-theme.js"></script>
  <?php foreach ($view->styles as $style): ?>
  <link rel="stylesheet" href="<?= $view->e($assets . 'css/' . $style) ?>">
  <?php endforeach; ?>
  <link rel="stylesheet" href="<?= $view->e($assets) ?>css/alix-layout.css">
  <link rel="stylesheet" href="<?= $view->e($assets) ?>css/alix-theme.css">
  <?php if ($themeCss !== 'alix-theme.css'): ?>
  <link rel="stylesheet" href="<?= $view->e($assets . 'css/' . $themeCss) ?>">
  <?php endif; ?>
  <?php if ($corpus): ?>
  <script>
    window.ALIX_BASE = <?= $json($view->apiBase) ?>;
    window.ALIX_CITATION_BASE = <?= $json($view->citationBase) ?>;
    window.ALIX_DOCUMENT_URL = function (slug) {
      const base = <?= $json(rtrim($view->corpusUrl, '/')) ?>;
      const prefixes = <?= $json($view->docPrefixes) ?>;
      const pages = <?= $json($view->toolNames) ?>;
      const short = !pages.includes(slug) && prefixes.some(prefix => slug.startsWith(prefix) && slug.length > prefix.length);
      return base + (short ? '/' : '/doc/') + encodeURIComponent(slug);
    };
  </script>
  <?php endif; ?>
  <?php foreach ($scripts as $script): ?>
  <script defer src="<?= $view->e($assets . 'js/' . $script) ?>"></script>
  <?php endforeach; ?>
</head>
<body>
  <header id="app-header" data-shared-params="<?= $view->e(implode(' ', $view->sharedParams)) ?>">
    <div class="app-nav">
      <?php if ($multi && isset($view->bases)): ?>
      <select id="app-corpus" aria-label="Corpus" title="Corpus" data-alix-corpus>
        <option value="<?= $view->e($view->homeUrl) ?>"<?= !$corpus ? ' selected' : '' ?>>Alix — Accueil</option>
        <?php foreach ($view->bases as $key => $info): ?>
        <option value="<?= $view->e($view->homeUrl . rawurlencode($key) . ($view->activePage === null ? '' : '/' . $view->activePage)) ?>"<?= $corpus && $view->baseKey === $key ? ' selected' : '' ?>><?= $view->e((string) ($info['label'] ?? $key)) ?></option>
        <?php endforeach; ?>
      </select>
      <?php elseif ($corpus): ?>
      <a class="app-corpus" data-alix-nav href="<?= $view->e($view->corpusUrl . $view->sharedQuery) ?>"><?= $view->e($view->title) ?></a>
      <?php else: ?>
      <a class="app-corpus" href="<?= $view->e($view->homeUrl) ?>">Alix</a>
      <?php endif; ?>
      <?php if ($corpus): ?>
      <nav class="app-tools" aria-label="Outils">
        <?php foreach ($view->toolbar as $name => $item): ?>
        <?php
        $label = is_array($item) ? ($item['label'] ?? $name) : $item;
        $tooltip = is_array($item) ? ($item['title'] ?? null) : null;
        ?>
        <a data-alix-nav href="<?= $view->e(rtrim($view->corpusUrl, '/') . '/' . $name . $view->sharedQuery) ?>"<?= $view->activePage === $name ? ' aria-current="page"' : '' ?><?= is_string($tooltip) ? ' title="' . $view->e($tooltip) . '"' : '' ?>><?= $view->e((string) $label) ?></a>
        <?php endforeach; ?>
      </nav>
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
    <?php if ($corpus): ?>
    <div class="app-query">
      <form id="alix-form" class="searchfield" name="alix" method="get" action="<?= $view->e($formAction) ?>"<?= $formUrl ? ' data-url' : '' ?><?= $formAutosubmit ? ' data-autosubmit' : '' ?>>
        <input name="q" type="search" id="alix-q" aria-label="Recherche" placeholder="<?= $view->e($view->placeholder) ?>" value="<?= $view->e($view->request->string('q') ?? '') ?>" autocomplete="off" autocapitalize="none" spellcheck="true" />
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
    </div>
    <?php endif; ?>
  </header>
  <main id="app-main" class="app-page <?= $view->e($view->page) ?><?= $view->activePage !== null ? ' tool-page' : '' ?>">
    <?= $view->content ?>
  </main>
</body>
</html>
