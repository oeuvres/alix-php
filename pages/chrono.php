<?php declare(strict_types=1);
/** @var \Oeuvres\Alix\View $view */

$view->styles[] = 'alix-suggestions.css';
$view->scripts[] = 'alix-query.js';
$view->scripts[] = 'alix-suggestions.js';
$view->scripts[] = 'alix-inspect.js';
$view->styles[] = 'alix-biblio.css';
$view->scripts[] = 'alix-biblio.js';
$view->scripts[] = 'alix-chrono.js';
$view->scripts[] = 'alix-form.js';

?>
  <div class="alix-with-suggestions" data-neighbors="chroneighbors.json">
  <aside id="alix-aside"><section id="alix-suggest" aria-live="polite">
    <?php require __DIR__ . "/../src/suggestions-table.php"; ?>
  </section></aside>
<div id="alix-chrono">
    <div class="results-options">
      <?php /* Server-query controls belong here, associated with alix-form. */ ?>
    </div>
    <div class="wrap">
      <div id="chronoterms"></div>
      <section id="biblio"></section>
    </div>
</div>

</div>
