<h1><?= $e($title) ?></h1>
<?php if (isset($base['numDocs'])): ?>
<p><?= (int) $base['numDocs'] ?> documents</p>
<?php endif; ?>
<form action="<?= $e($link($mode, $baseKey, '/q')) ?>" method="get" class="app-search">
  <label for="q">Recherche</label>
  <input type="search" id="q" name="q" placeholder="Rechercher…">
  <button type="submit">Rechercher</button>
</form>
