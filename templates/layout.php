<?php
use function Oeuvres\Alix\appPath;

$assets = appPath() . '/assets/';
$search = $template === 'q';
$document = $template === 'doc';
$corpus = isset($baseKey, $mode);

$styles = ['alix-ui.css'];
$scripts = [];
switch ($template) {
    case 'q':
        $styles[] = 'alix-search.css';
        $styles[] = 'alix-histo.css';
        $scripts = ['alix-form.js', 'alix-search.js', 'alix-snipcite.js'];
        break;
    case 'doc':
        $scripts = ['alix-snipcite.js'];
        break;
}
$styles[] = 'alix-layout.css';

$json = static fn ($value): string => json_encode($value, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES);
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $e($title) ?> — Alix.php</title>
  
  <?php foreach ($styles as $style): ?>
  <link rel="stylesheet" href="<?= $e($assets . 'css/' . $style) ?>">
  <?php endforeach; ?>

  <script>
    window.ALIX_BASE = <?= $json($apiBase) ?>;
    window.ALIX_CITATION_BASE = <?= $json($citationBase) ?>;
    window.ALIX_DOCUMENT_URL = function (slug) {
      const base = <?= $json(rtrim($link($mode, $baseKey), '/')) ?>;
      const prefixes = <?= $json($docPrefixes) ?>;
      const short = prefixes.some(prefix => slug.startsWith(prefix) && slug.length > prefix.length);
      return base + (short ? '/' : '/doc/') + encodeURIComponent(slug);
    };
  </script>

  <?php foreach ($scripts as $script): ?>
  <script defer src="<?= $e($assets . 'js/' . $script) ?>"></script>
  <?php endforeach; ?>
</head>
<body>
  <header id="app-header" class="surface chrome">
    <a class="app-brand" href="<?= $e(appPath() . '/') ?>">Alix.php</a>
    <?php if ($corpus): ?>
    <a class="app-corpus" href="<?= $e($link($mode, $baseKey)) ?>"><?= $e($title) ?></a>
    <?php if ($search): ?>
    <?php require __DIR__ . '/search-form.php'; ?>
    <?php else: ?>
    <a class="button" href="<?= $e($link($mode, $baseKey, '/q')) ?>">Rechercher</a>
    <?php endif; ?>
    <?php endif; ?>
  </header>
  <?php if ($search): ?>
  <?= $content ?>
  <?php else: ?>
  <main class="app-page">
    <?= $content ?>
  </main>
  <?php endif; ?>
</body>
</html>
