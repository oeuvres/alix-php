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
            <?php if ($o['hint'] !== ''): ?>
            <button type="button" class="control-hint-button" id="<?= $id ?>-hint-button"
              popovertarget="<?= $id ?>-hint" aria-label="Information : <?= $ariaLabel ?>">i</button>
            <div id="<?= $id ?>-hint" popover="auto" class="control-hint-panel"
              role="region" aria-labelledby="<?= $id ?>-hint-button"><?= $o['hint'] ?></div>
            <?php endif; ?>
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

    private static function e($value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
