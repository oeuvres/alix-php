<?php declare(strict_types=1);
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
$view->scripts[] = 'alix-form.js';
$view->formAutosubmit = true;
?>
<div class="alix-with-suggestions" data-neighbors="neighbors.json">
  <aside id="alix-aside"><section id="alix-suggest" aria-live="polite">
    <?php require __DIR__ . "/../src/suggestions-table.php"; ?>
  </section></aside>
<div id="alix-compass">
  <div class="results-options">
    <label title="Nombre de mots affichés.">
      <div>Mots : <output for="terms" id="terms-out">30</output></div>
      <input type="number" id="terms" name="terms" min="1" max="100" value="30" 
        form="alix-form" data-autosubmit="input" hidden>
      <input type="range" id="terms-range" data-for="terms" list="terms-list"
        form="alix-form" aria-label="Nombre de mots">
      <datalist id="terms-list">
        <option value="1">
        <option value="5">
        <option value="10">
        <option value="20">
        <option value="30">
        <option value="40">
        <option value="50">
        <option value="75">
        <option value="100">
      </datalist>
    </label>

    <label title="Nombre de mots maximum autour et entre les pivots trouvés.">
      <div>Contexte ± <output for="slop" id="slop-out">30</output> mots</div>
      <!-- The number input owns the URL value; the range is an equidistant
           selector for the useful, deliberately non-linear context sizes. -->
      <input type="number" id="slop" name="slop" min="0" max="200" value="30" form="alix-form"
        data-autosubmit="input" hidden>
      <input type="range" id="slop-range" data-for="slop" list="slop-list"
        form="alix-form" aria-label="Contexte en mots">
      <datalist id="slop-list">
        <option value="0">
        <option value="1">
        <option value="2">
        <option value="3">
        <option value="5">
        <option value="10">
        <option value="15">
        <option value="20">
        <option value="30">
        <option value="40">
        <option value="50">
        <option value="100">
        <option value="200">
      </datalist>
    </label>
    <label class="sort">
      <div>Filtre</div>
      <select name="tflag" class="select sort" form="alix-form">
        <option></option>
        <option value="NOUN,ADJ,VERB">Mots de la langue</option>
        <option value="NOUN">Noms communs</option>
        <option value="ADJ">Adjectifs</option>
        <option value="VERB">Verbes</option>
        <option value="NOUN,ADJ">Noms + adj.</option>
        <option value="AUCTOR">Auteurs</option>
      </select>
    </label>
    <label class="sort" title="(SimpleRidf) 0 = fréquents, 0.5 = pertinents, 1 = exclusifs">
      <div>Spécificité : <input type="number" form="alix-form" id="specif" name="specif" step="0.1" min="0" max="1" value="0.5" size="3"></div>
      <input type="range" data-for="specif" step="0.1" min="0" max="1" value="0.5" >
    </label>
    <label class="sort" title="Clusters de co-occurrence">
      <div>Regroupements : <input type="number" form="alix-form" id="clusters" name="clusters" min="1" max="5" value="3" size="3" data-autosubmit="input"></div>
      <input type="range" data-for="clusters" min="0" max="5" value="3"/>
    </label>


  </div>

  <div class="wrap">
    <div id="plot">
      <div class="msg" id="msg">Chargement…</div>
    </div>
    <div id="map-info"></div>
  </div>
</div>

</div>
