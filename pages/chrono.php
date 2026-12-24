<?php declare(strict_types=1);

$styles[] = 'alix-suggestions.css';
$scripts[] = 'alix-query.js';
$scripts[] = 'alix-suggestions.js';
$scripts[] = 'alix-inspect.js';
$styles[] = 'alix-biblio.css';
$scripts[] = 'alix-biblio.js';
$scripts[] = 'alix-chrono.js';
$scripts[] = 'alix-form.js';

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
