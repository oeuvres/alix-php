<form id="alix-form" class="searchfield" name="alix" method="get">
      <svg class="icon icon-search" aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input name="q" type="search" id="alix-q" aria-label="Recherche" placeholder="<?= htmlspecialchars($placeholder ?? 'Rechercher…', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?>" autocomplete="off"
        autocapitalize="none" spellcheck="true" />
      <button id="alix-reset" class="reset" type="reset" title="Effacer la recherche">
        <svg class="icon icon-cross" aria-hidden="true" viewBox="0 0 24 24">
          <path d="m19 6-1-1-6 6-6-6-1 1 6 6-6 6 1 1 6-6 6 6 1-1-6-6z" />
        </svg>
      </button>
    </form>
    <button id="alix-submit" type="submit" form="alix-form">Rechercher</button>

