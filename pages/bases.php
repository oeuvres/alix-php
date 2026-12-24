<h1>Corpora</h1>
<ul>
<?php foreach ($bases as $key => $info): ?>
    <li><a data-alix-nav href="<?= $e($homeUrl . rawurlencode($key) . $sharedQuery) ?>"><?= $e((string) ($info['label'] ?? $key)) ?></a><?php if (isset($info['numDocs'])): ?> (<?= (int) $info['numDocs'] ?> documents)<?php endif; ?></li>
<?php endforeach; ?>
</ul>
