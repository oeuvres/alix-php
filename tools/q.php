<?php declare(strict_types=1);
/**
 * @label Recherche
 */
$styles[] = 'alix-search.css';
$styles[] = 'alix-histo.css';
$scripts[] = 'alix-search.js';
$scripts[] = 'alix-snipcite.js';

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
          <details class="advanced-options">
            <summary>Paramètres avancés</summary>
            <label class="sort" title="(SimpleMaths) 0 = fréquents, 0.5=pertinents, 1 = exclusifs">
              <div>Spécificité : <input type="number" form="alix-form" id="specif" name="specif" step="0.1" min="0" max="1" value="0.5" size="3" /></div>
              <input type="range" aria-label="Spécificité" list="specif-values" data-for="specif">
              <datalist id="specif-values">
                <option value="0" label="fréquence">
                <option value="0.1">
                <option value="0.2">
                <option value="0.3">
                <option value="0.4">
                <option value="0.5">
                <option value="0.6">
                <option value="0.7">
                <option value="0.8">
                <option value="0.9">
                <option value="1">
              </datalist>
            </label>
          </details>
        </div>
        <table id="alix-terms">
          <caption id="alix-terms-caption"></caption>
          <tbody id="alix-terms-body"></tbody>
        </table>
      </section>

    </aside>

    <section id="alix-main" aria-label="Résultats de recherche">

      <div id="alix-filter">

        <?php if (!empty($domains)): ?>
        <fieldset class="domains" id="domains-bar">
          <legend>Domaines</legend>
          <?php foreach ($domains as $domain): ?>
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
        <div title="Nombre de mots maximum entre les mots trouvés.">
          <label>Contexte : <input type="number" form="alix-form" id="slop" name="slop" min="0" max="200" value="30" size="3" /> mots</label>
          <input type="range" aria-label="Contexte" list="slop-values" data-for="slop">
          <datalist id="slop-values">
            <option value="0">
            <option value="1">
            <option value="3">
            <option value="5">
            <option value="10">
            <option value="15">
            <option value="20">
            <option value="30">
            <option value="50">
            <option value="100">
            <option value="200">
          </datalist>
        </div>
        <div title="Mots avant et après un extrait ou au moins un mot est trouvé.">
          <label>Avant/après : <input type="number" form="alix-form" id="ctx" name="ctx" min="0" max="200" value="10" size="3" /> mots</label>
          <input type="range" aria-label="Avant/après" list="ctx-values" data-for="ctx">
          <datalist id="ctx-values">
            <option value="0">
            <option value="5">
            <option value="10">
            <option value="20">
            <option value="30">
            <option value="40">
            <option value="50">
            <option value="100">
            <option value="150">
            <option value="200">
          </datalist>
        </div>
        <label class="sort">
          <div>Ordre</div>
          <select aria-label="Ordre des résultats" form="alix-form" name="sort" class="select sort">
            <option value="snippets" title="Extraits pertinents">extraits</option>
            <option value="score">documents</option>
            <option value="date">date</option>
          </select>
        </label>
        <div>
          <label><input type="number" id="docs" name="docs" min="1" max="500" value="20" form="alix-form" size="3" /> résultats / page</label>
          <input type="range" aria-label="Résultats par page" list="docs-values" data-for="docs" />
          <datalist id="docs-values">
            <option value="1">
            <option value="10">
            <option value="20">
            <option value="50">
            <option value="100">
            <option value="200">
            <option value="500">
          </datalist>
        </div>
        <div>
          <label><input type="number" id="snippets" name="snippets" min="0" max="100" value="3" form="alix-form" size="3"> extraits / texte</label>
          <input type="range" aria-label="Extraits par texte" data-for="snippets" list="snippets-values">
          <datalist id="snippets-values">
            <option value="0">
            <option value="1">
            <option value="3">
            <option value="5">
            <option value="10">
            <option value="50">
            <option value="100">
          </datalist>
        </div>
      </div>

      <div id="alix-results" aria-live="polite"></div>
      <noscript>JavaScript est nécessaire pour la recherche.</noscript>

    </section>

  </div>
