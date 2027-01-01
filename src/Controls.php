<?php

declare(strict_types=1);

namespace Oeuvres\Alix;

/**
 * Shared query controls. PHP renders defaults and markup; the page's
 * JavaScript owns URL restoration and query submission.
 */
final class Controls
{
    private function __construct() {}

    public static function clusters(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'clusters',
            'label' => 'Regroupements',
            'value' => 4,
            'min' => 0,
            'max' => 5,
            'hint' => <<<'HTML'
<p>Nombre de groupes de mots détectés dans le graphe des associations positives, indépendamment de leur position sur la carte.</p>
<p>Avec 0 ou 1 groupe, les bulles ne sont pas colorées par regroupements. Ce réglage concerne les cartes sans requête ou avec un seul pivot sans foyers distincts.</p>
HTML
        ], $options));
    }

    public static function ctx(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'ctx',
            'unit' => 'mots avant/après',
            'value' => 10,
            'min' => 0,
            'max' => 200,
            'presets' => [0, 5, 10, 20, 30, 40, 50, 100, 150, 200],
            'hint' => <<<'HTML'
<p>Nombre de mots affichés avant et après chaque extrait (<b><span data-value="ctx"></span></b> de chaque côté). Ce réglage ne modifie pas la distance autorisée entre les mots recherchés.</p>
HTML
        ], $options));
    }

    public static function docs(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'docs',
            'label' => 'Résultats',
            'value' => 20,
            'min' => 1,
            'max' => 500,
            'presets' => [1, 10, 20, 50, 100, 200, 500],
            'unit' => '/ page',
            'hint' => '<p>Nombre maximal de résultats par page : extraits ou documents, selon l’ordre choisi.</p>',
        ], $options));
    }

    public static function slop(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'slop',
            'unit' => 'mots entre les occurrences',
            'value' => 30,
            'min' => 0,
            'max' => 200,
            'presets' => [0, 1, 2, 3, 5, 10, 15, 20, 30, 40, 50, 100, 200],
            'hint' => <<<'HTML'
<p>Nombre maximal de mots séparant deux occurrences trouvées : <b><span data-value="slop"></span></b>. Les passages enchaînent les occurrences, tant qu’elles ne sont pas séparées par plus de mots.</p>
HTML
        ], $options));
    }

    public static function snippets(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'snippets',
            'label' => 'Extraits',
            'value' => 3,
            'min' => 0,
            'max' => 100,
            'presets' => [0, 1, 3, 5, 10, 50, 100],
            'unit' => '/ texte',
            'hint' => '<p>Nombre maximal d’extraits affichés par document dans une liste de documents. À 0, seuls les documents sont présentés.</p>',
        ], $options));
    }

    public static function sort(array $options = []): void
    {
        self::selectControl(array_replace([
            'name' => 'sort',
            'label' => 'Trier',
            'ariaLabel' => 'Ordre de tri des résultats',
            'value' => 'snippets',
            'options' => [
                'snippets' => 'passages',
                'score' => 'textes',
                'date' => 'date',
            ],
            'hint' => <<<'HTML'
<p>Choix de l’ordre de tri des résultats :</p>
<ul>
  <li><b>Passages</b>. Le score est calculé sur les mots de chaque passage (mots avant, après, et entre les occurrences). Chaque mot a un score de spécificité relativement à la totalité de l’œuvre. Plus un passage contient des mots calculés comme <i>significatifs</i>, plus le score du passage est élevé. Cette métrique est proposée pour retrouver des passages spécialement sémantiques avec une densité importante de concepts autour des mots de la requête.</li>
  <li><b>textes</b>. Ce score de pertinence conventionnel (BM25) calcule une distance entre les mots de la requêtes et tout le contenu des textes. Cette métrique est prposée pour retrouver les textes les plus pertinents pour la requête.</li>
  <li><b>date</b>. Les textes suivent l’ordre chronologique.</li>
</ul>
HTML
        ], $options));
    }

    public static function specif(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'specif',
            'label' => 'Spécificité',
            'value' => 0.5,
            'min' => 0,
            'max' => 1,
            'step' => 0.1,
            'hint' => <<<'HTML'
<p>Les mots <i>spécifiques</i> sont calculés sur la totalité des mots sélectionnés autour des occurrences de la requête. </p>
<ul>
  <li><b>0</b>. Les mots les plus fréquents dans la sélection, rangés en ordre de fréquence décroissante.</li>
  <li><b>0,5</b>. Entre fréquences relatives et exclusives, mots rangés selon un score de spécificité (SimpleRidf). La formule est conçue pour relever les mots les plus <i>significatifs</i>, ni trop fréquents dans le reste du corpus (0), ni trop rares et particuliers à cette sélection (1).</li>
  <li><b>1</b>. Les mots qui sont exclusivement dans la sélection (relativement au reste du corpus), rangés en ordre de fréquence décroissante.</li>
</ul>
HTML
        ], $options));
    }

    public static function terms(array $options = []): void
    {
        self::rangeControl(array_replace([
            'name' => 'terms',
            'label' => 'Mots',
            'value' => 50,
            'min' => 1,
            'max' => 100,
            'presets' => [1, 5, 10, 20, 30, 40, 50, 75, 100],
            'hint' => '<p>Mots sélectionnés pour la carte, sélectionnés selon leur score de spécificité.</p>',
        ], $options));
    }

    public static function tflag(array $options = []): void
    {
        self::selectControl(array_replace([
            'name' => 'tflag',
            'label' => 'Filtre',
            'ariaLabel' => 'Filtre lexical',
            'value' => '',
            'options' => [
                '' => 'Tous',
                'NOUN' => 'Noms communs',
                'ADJ' => 'Adjectifs',
                'VERB' => 'Verbes',
                'NOUN,ADJ' => 'Noms + adj.',
                'NOUN,ADJ,VERB' => 'Noms + adj. + verbes',
                'PROPN' => 'Noms propres',
            ],
            'hint' => <<<'HTML'
<p>Limite les mots proposés aux catégories lexicales choisies, sans modifier la requête.</p>
<ul>
  <li><b>Tous</b> : aucun filtre lexical supplémentaire.</li>
  <li><b>Mots de la langue</b> : noms communs, adjectifs et verbes.</li>
  <li><b>Auteurs</b> : noms identifiés comme auteurs dans l’index.</li>
</ul>
HTML
        ], $options));
    }

    /**
     * Render a single-select query control.
     *
     * Required: name, options (value => label).
     * Optional: id (defaults to name), label, ariaLabel, value
     * (defaults to the first option), form (alix-form),
     * hint (trusted author-written HTML, with optional data-value slots).
     * The caller supplies unique ids and a valid default option.
     */
    public static function selectControl(array $options): void
    {
        $o = $options + [
            'id' => $options['name'],
            'label' => '',
            'ariaLabel' => '',
            'value' => array_key_first($options['options']),
            'form' => 'alix-form',
            'hint' => '',
        ];
        $id = self::e($o['id']);
        $label = self::e($o['label']);
        $ariaLabel = self::e($o['ariaLabel'] !== '' ? $o['ariaLabel'] : ($o['label'] !== '' ? $o['label'] : $o['name']));
        ?>
        <div class="select-control">
          <div class="select-control-label">
            <?php if ($label !== ''): ?>
            <label for="<?= $id ?>"><?= $label ?></label>
            <?php endif; ?>
            <?php self::hint($id, $ariaLabel, $o['hint']); ?>
          </div>
          <select id="<?= $id ?>" name="<?= self::e($o['name']) ?>" class="select"
            form="<?= self::e($o['form']) ?>"<?= $label === '' || $o['ariaLabel'] !== '' ? ' aria-label="' . $ariaLabel . '"' : '' ?>>
            <?php foreach ($o['options'] as $value => $text): ?>
            <option value="<?= self::e($value) ?>"<?= (string) $value === (string) $o['value'] ? ' selected' : '' ?>><?= self::e($text) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <?php
    }

    /**
     * Render a numeric field and its unnamed range proxy.
     *
     * Required: name, value, min, max. Optional: id (defaults to name),
     * label (including punctuation), step (1),
     * presets (equidistant slider positions), unit, form (alix-form),
     * live (debounced input autosubmit on forms opting in),
     * hint (trusted author-written HTML).
     * Without a label, unit becomes the label after the number input.
     * Within a hint, data-value="control-id" displays that input's live value.
     * Each id must be unique on the page.
     */
    public static function rangeControl(array $options): void
    {
        $o = $options + [
            'id' => $options['name'],
            'label' => '',
            'step' => 1,
            'presets' => [],
            'unit' => '',
            'form' => 'alix-form',
            'live' => false,
            'hint' => '',
        ];
        $id = self::e($o['id']);
        $name = self::e($o['name']);
        $label = self::e($o['label']);
        $unit = self::e($o['unit']);
        $ariaLabel = $label !== '' ? $label : ($unit !== '' ? $unit : $name);
        $value = self::e($o['value']);
        $form = self::e($o['form']);
        $bounds = ' min="' . self::e($o['min']) . '" max="' . self::e($o['max'])
            . '" step="' . self::e($o['step']) . '"';
        ?>
        <div class="range-control">
          <div class="range-control-label">
            <?php if ($label !== ''): ?>
            <label for="<?= $id ?>"><?= $label ?></label>
            <?php endif; ?>
            <input type="number" id="<?= $id ?>" name="<?= $name ?>" value="<?= $value ?>"<?= $bounds ?>
              form="<?= $form ?>" size="3"<?= $o['live'] ? ' data-autosubmit="input"' : '' ?><?= $label === '' && $unit === '' ? ' aria-label="' . $ariaLabel . '"' : '' ?>>
            <?php if ($unit !== '' && $label === ''): ?>
            <label for="<?= $id ?>"><?= $unit ?></label>
            <?php elseif ($unit !== ''): ?>
            <span><?= $unit ?></span>
            <?php endif; ?>
            <?php self::hint($id, $ariaLabel, $o['hint']); ?>
          </div>
          <input type="range" id="<?= $id ?>-range" data-for="<?= $id ?>" aria-label="<?= $ariaLabel ?>"
            value="<?= $value ?>"<?= $bounds ?><?= $o['presets'] ? ' list="' . $id . '-values"' : '' ?>>
          <?php if ($o['presets']): ?>
          <datalist id="<?= $id ?>-values">
            <?php foreach ($o['presets'] as $preset): ?>
            <option value="<?= self::e($preset) ?>"></option>
            <?php endforeach; ?>
          </datalist>
          <?php endif; ?>
        </div>
        <?php
    }

    /**
     * Render the same native popover for any control.
     * The id and label are already escaped; the hint is trusted HTML.
     */
    private static function hint(string $id, string $ariaLabel, string $html): void
    {
        if ($html === '') return;
        ?>
        <button type="button" class="control-hint-button" id="<?= $id ?>-hint-button"
          popovertarget="<?= $id ?>-hint" aria-label="Information : <?= $ariaLabel ?>">ⓘ</button>
        <div id="<?= $id ?>-hint" popover="auto" class="control-hint-panel"
          role="region" aria-labelledby="<?= $id ?>-hint-button"><?= $html ?></div>
        <?php
    }

    private static function e($value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
