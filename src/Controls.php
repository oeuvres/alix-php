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
            'label' => 'Avant/après',
            'value' => 10,
            'min' => 0,
            'max' => 200,
            'presets' => [0, 5, 10, 20, 30, 40, 50, 100, 150, 200],
            'unit' => 'mots',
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
            'label' => 'Contexte',
            'value' => 30,
            'min' => 0,
            'max' => 200,
            'presets' => [0, 1, 2, 3, 5, 10, 15, 20, 30, 40, 50, 100, 200],
            'unit' => 'mots',
            'hint' => <<<'HTML'
<p>Dans la recherche, nombre maximal de positions libres entre les mots d’une requête de proximité. À 0, les mots doivent se suivre.</p>
<p>Pour les cooccurrences, étendue du contexte autour des occurrences recherchées : <b>±<span data-value="slop"></span> mots</b>.</p>
<p>Sur une carte sans requête, distance maximale entre les occurrences des deux mots d’une paire.</p>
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
<p>Règle le classement des mots selon leur fréquence et leur spécificité dans la sélection, par rapport au corpus.</p>
<ul>
  <li><b>0</b> : mots fréquents.</li>
  <li><b>0,5</b> : compromis entre fréquence et spécificité.</li>
  <li><b>1</b> : mots exclusifs à la sélection.</li>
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
            'hint' => '<p>Nombre maximal de mots sélectionnés pour la carte, selon leur classement. Certains peuvent être absents du modèle lexical.</p>',
        ], $options));
    }

    /**
     * Render a numeric field and its unnamed range proxy.
     *
     * Required: name, label, value, min, max. Optional: id (defaults to name),
     * step (1), presets (equidistant slider positions), unit, form
     * (alix-form), output (read-only value display), live (debounced input
     * autosubmit on forms opting in), hint (trusted author-written HTML).
     * Within a hint, data-value="control-id" displays that input's live value.
     * Each id must be unique on the page.
     */
    public static function rangeControl(array $options): void
    {
        $o = $options + [
            'id' => $options['name'],
            'step' => 1,
            'presets' => [],
            'unit' => '',
            'form' => 'alix-form',
            'output' => false,
            'live' => false,
            'hint' => '',
        ];
        $id = self::e($o['id']);
        $name = self::e($o['name']);
        $label = self::e($o['label']);
        $value = self::e($o['value']);
        $form = self::e($o['form']);
        $bounds = ' min="' . self::e($o['min']) . '" max="' . self::e($o['max'])
            . '" step="' . self::e($o['step']) . '"';
        ?>
        <div class="range-control">
          <div class="range-control-label">
            <label for="<?= $id ?><?= $o['output'] ? '-range' : '' ?>"><?= $label ?> :</label>
            <input type="number" id="<?= $id ?>" name="<?= $name ?>" value="<?= $value ?>"<?= $bounds ?>
              form="<?= $form ?>" size="3"<?= $o['live'] ? ' data-autosubmit="input"' : '' ?><?= $o['output'] ? ' hidden' : '' ?>>
            <?php if ($o['output']): ?>
            <output for="<?= $id ?>" id="<?= $id ?>-out"><?= $value ?></output>
            <?php endif; ?>
            <?php if ($o['unit'] !== ''): ?>
            <span><?= self::e($o['unit']) ?></span>
            <?php endif; ?>
            <?php if ($o['hint'] !== ''): ?>
            <button type="button" class="control-hint-button" id="<?= $id ?>-hint-button"
              data-hint="<?= $id ?>-hint" aria-label="Information : <?= $label ?>"
              aria-expanded="false" aria-controls="alix-control-hint">i</button>
            <template id="<?= $id ?>-hint"><?= $o['hint'] ?></template>
            <?php endif; ?>
          </div>
          <input type="range" id="<?= $id ?>-range" data-for="<?= $id ?>" aria-label="<?= $label ?>"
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

    private static function e($value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
