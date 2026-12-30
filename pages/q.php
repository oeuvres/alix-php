<?php declare(strict_types=1);
use Oeuvres\Alix\Controls;

/** @var \Oeuvres\Alix\View $view */
$view->styles[] = 'alix-suggestions.css';
$view->scripts[] = 'alix-query.js';
$view->scripts[] = 'alix-suggestions.js';
$view->styles[] = 'alix-search.css';
$view->styles[] = 'alix-histo.css';
$view->scripts[] = 'alix-search.js';
$view->scripts[] = 'alix-snipcite.js';

?>
<div id="alix-search">

    <aside id="alix-aside">
      <section id="alix-suggest" aria-live="polite">
        <div class="results-options">
          <label class="sort">
            <div>Filtre</div>
            <select aria-label="Filtre lexical" form="alix-form" name="tflag" class="select sort">
              <option></option>
              <option value="NOUN">Noms</option>
              <option value="ADJ">Adjectifs</option>
              <option value="NOUN,ADJ">Noms + adj.</option>
              <option value="VERB">Verbes</option>
              <option value="AUCTOR">Auteurs</option>
            </select>
          </label>
          <?php Controls::specif(); ?>
        </div>
        <?php require __DIR__ . '/../src/suggestions-table.php'; ?>
      </section>

    </aside>

    <section id="alix-main" aria-label="Résultats de recherche">

      <div id="alix-filter">

        <?php if (!empty($view->domains)): ?>
        <fieldset class="domains" id="domains-bar">
          <legend>Domaines</legend>
          <?php foreach ($view->domains as $domain): ?>
          <label class="domain">
            <input type="checkbox" form="alix-form" name="t" value="<?= htmlspecialchars($domain, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?>" />
            <span><?= htmlspecialchars($domain, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?></span>
          </label>
          <?php endforeach; ?>
        </fieldset>
        <?php endif; ?>
        <div id="year-bar" hidden class="toolbar" role="toolbar" aria-label="Filtre par dates">
          <div id="year-left">
            <label for="year-start" class="sr-only">Année de début</label>
            <input name="start" id="year-start" class="year" autocomplete="off" type="number" form="alix-form" />
          </div>
          <div id="year-center">
            <svg class="alix-histo" id="alix-histo"></svg>
          </div>
          <div id="year-right">
            <label for="year-end" class="sr-only">Année de fin</label>
            <input name="end" id="year-end" class="year" autocomplete="off" type="number" form="alix-form" />
          </div>
        </div>


      </div>
      <div class="results-options">
        <?php Controls::slop(); ?>
        <?php Controls::ctx(); ?>
        <label class="sort">
          <div>Ordre</div>
          <select aria-label="Ordre des résultats" form="alix-form" name="sort" class="select sort">
            <option value="snippets" title="Extraits pertinents">extraits</option>
            <option value="score">documents</option>
            <option value="date">date</option>
          </select>
        </label>
      </div>

      <div id="alix-results" aria-live="polite" tabindex="-1"></div>
      <nav id="alix-results-pager" class="alix-pager" aria-label="Pagination des résultats" hidden>
        <button type="button" data-page="prev" title="Précédent" aria-label="Précédent">‹</button>
        <span role="status"></span>
        <button type="button" data-page="next" title="Suivant" aria-label="Suivant">›</button>
      </nav>
      <noscript>JavaScript est nécessaire pour la recherche.</noscript>

    </section>

  </div>
