<?php /** @var \Oeuvres\Alix\View $view */ ?>
<h1><?= $view->e($view->title) ?></h1>
<?php if (isset($view->base['numDocs'])): ?>
<p><?= (int) $view->base['numDocs'] ?> documents</p>
<?php endif; ?>
