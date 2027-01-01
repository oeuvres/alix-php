<?php declare(strict_types=1);
use Oeuvres\Alix\Controls;

/** @var \Oeuvres\Alix\View $view */
$models = $view->base['models'] ?? [];
if (!is_array($models) || !$models) {
    echo '<p>Aucun modèle vectoriel disponible pour ce corpus.</p>';
    return;
}
$view->styles[] = 'alix-suggestions.css';
$view->scripts[] = 'alix-query.js';
$view->scripts[] = 'alix-suggestions.js';
$view->scripts[] = 'alix-inspect.js';
$view->styles[] = 'alix-search.css';
$view->styles[] = 'alix-map.css';
$view->scripts[] = 'alix-map.js';
$view->formAutosubmit = true;
?>
<div class="alix-with-suggestions" data-neighbors="neighbors.json">
  <aside id="alix-aside"><section id="alix-suggest" aria-live="polite">
    <?php require __DIR__ . "/../src/suggestions-table.php"; ?>
  </section></aside>
<div id="alix-compass">
  <div class="results-options">
    <?php Controls::terms(['live' => true]); ?>
    <?php Controls::slop(['live' => true]); ?>
    <?php Controls::tflag(); ?>
    <?php Controls::specif(); ?>
    <?php Controls::clusters(['live' => true]); ?>
  </div>

  <div class="wrap">
    <div id="plot">
      <div class="msg" id="msg">Chargement…</div>
    </div>
    <div id="map-info"></div>
  </div>
</div>

</div>
