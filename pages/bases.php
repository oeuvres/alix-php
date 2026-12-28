<?php /** @var \Oeuvres\Alix\View $view */ ?>
<h1>Corpora</h1>
<ul>
<?php foreach (($view->bases ?? []) as $key => $info): ?>
    <li><a data-alix-nav href="<?= $view->e($view->homeUrl . rawurlencode($key) . $view->sharedQuery) ?>"><?= $view->e((string) ($info['label'] ?? $key)) ?></a><?php if (isset($info['numDocs'])): ?> (<?= (int) $info['numDocs'] ?> documents)<?php endif; ?></li>
<?php endforeach; ?>
</ul>
