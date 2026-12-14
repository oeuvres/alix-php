<?php
use function Oeuvres\Alix\appPath;

$assets = appPath() . '/assets/';
$search = ($page ?? '') === 'q';
$corpus = isset($baseKey, $mode);
$documentPage = in_array($page ?? '', ['doc', 'shortdoc'], true);
$json = static fn ($value): string => json_encode($value, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES);
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $e($title) ?> — Alix.php</title>
  
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-ui.css">
  
  <?php if ($search): ?>
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-search.css">
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-histo.css">
  <?php endif; ?>
  
  <link rel="stylesheet" href="<?= $e($assets) ?>css/alix-layout.css">

  <?php if ($corpus && ($search || $documentPage)): ?>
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
  <?php endif; ?>

  <?php if ($search): ?>
  <script defer src="<?= $e($assets) ?>js/alix-form.js"></script>
  <script defer src="<?= $e($assets) ?>js/alix-search.js"></script>
  <?php endif; ?>

  <?php if ($search || $documentPage): ?>
  <script defer src="<?= $e($assets) ?>js/alix-snipcite.js"></script>
  <?php endif; ?>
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
