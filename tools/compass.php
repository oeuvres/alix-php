<?php declare(strict_types=1);

/**
 * @label Carte
 * @requires models
 */
$models = $base['models'] ?? [];
if (!is_array($models) || !$models) {
    echo '<p>Aucun modèle vectoriel disponible pour ce corpus.</p>';
    return;
}
$styles[] = 'alix-search.css';
$styles[] = 'alix-map.css';
$scripts[] = 'alix-map.js';
$scripts[] = 'alix-form.js';
$formAutosubmit = true;
?>
<div id="alix-compass">
  <div class="results-options">
    <label title="Nombre de mots affichés.">
      <div>Nœuds <output for="terms" id="terms-out">30</output> mots</div>
      <input type="range" id="terms" name="terms" min="1" max="200" value="30" step="1"
        form="alix-form" data-autosubmit="input">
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
  </div>
  <details class="advanced-options">
    <summary>Paramètres avancés</summary>
    <div class="results-options">
      <label class="sort">
        <div>Formule</div>
        <select name="tsort" class="select sort" form="alix-form">
          <option></option>
          <option value="simpleridf">Simple RIDF</option>
          <option value="simpledisp">SimpleMaths Dispersion</option>
          <option value="simple">SimpleMathsα</option>
          <option value="fisher">Fisherα</option>
          <option value="g2">G²α</option>
          <option value="bm25a">BM25α</option>
          <option value="tfidf">TF-IDFα</option>
          <option value="chi2">χ²α</option>
        </select>
      </label>

      <label class="sort" title="(SimpleMaths) 0 = fréquents, 0.5 = pertinents, 1 = exclusifs">
        <div>Spécificité : <input type="number" form="alix-form" id="specif" name="specif" step="0.1" min="0" max="1" value="0.5" size="3"></div>
        <input type="range" list="specif-values" data-for="specif">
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
      <label class="sort">
        <div>Modèle</div>
        <select name="model" class="select sort" form="alix-form">
          <?php foreach ($models as $model): ?>
            <option value="<?= $e($model) ?>"><?= $e($model) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <label class="sort">
        <div>Projection</div>
        <select name="layout" class="select sort" form="alix-form">
          <option value="pca">PCA</option>
          <option value="lpp">LPP</option>
          <option value="umap">UMAP</option>
          <option value="mds">MDS</option>
          <option value="centred">Centred MDS</option>
          <option value="mds_cosine">Cosine MDS</option>
        </select>
      </label>
      <label class="sort">
        <div>Axes</div>
        <select name="axes" class="select sort" form="alix-form">
          <option value="1,2">PC1 – PC2</option>
          <option value="1,3">PC1 – PC3</option>
          <option value="2,3">PC2 – PC3</option>
          <option value="1,4">PC1 – PC4</option>
          <option value="2,4">PC2 – PC4</option>
          <option value="3,4">PC3 – PC4</option>
        </select>
      </label>
    </div>
  </details>

  <div class="wrap">
    <div id="plot">
      <div class="msg" id="msg">Chargement…</div>
    </div>
    <div id="map-info"></div>
  </div>
</div>
