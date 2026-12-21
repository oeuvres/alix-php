(() => {
  "use strict";
  const root = document.querySelector('[data-neighbors]');
  const q = document.getElementById('alix-q');
  const body = document.getElementById('alix-terms-body');
  const caption = document.getElementById('alix-terms-caption');
  if (!root || !q || !body || !caption) return;
  const endpoint = root.dataset.neighbors;
  const chronological = endpoint === 'chroneighbors.json';
  const query = window.AlixQuery;
  let completing = false;
  let timer;
  let focuses = [];
  let active = null;
  let committed = q.value;
  const request = window.AlixSuggestions.requester(body, word => {
    query.insertTerm(q, word, !completing);
    q.form.requestSubmit();
  });

  function select(entry) {
    active = entry;
    document.dispatchEvent(new CustomEvent('alix:inspect', {detail: entry}));
  }

  function describe(label, suffix) {
    const strong = document.createElement('b');
    strong.textContent = label;
    caption.replaceChildren(strong, ' : ' + suffix);
  }

  function inspect(value, color, label) {
    clearTimeout(timer);
    completing = false;
    // Keep the focus colours attached to their resolved lexical queries.
    const entry = focuses.find(item => item && item.value === value);
    color = color || entry?.color;
    label = label || entry?.label || value;
    if (!value) {
      request.cancel();
      select(null);
      body.replaceChildren();
      caption.textContent = 'Sélectionner un mot';
      return;
    }
    select({value, color, label});
    const params = new URLSearchParams(location.search);
    const p = new URLSearchParams();
    for (const key of ['model', 'ftext', 'fyear', 'type', 't']) {
      for (const v of params.getAll(key)) p.append(key, v);
    }
    p.set('terms', '20');
    p.set('q', value);
    describe(label, chronological ? 'évolutions similaires' : 'voisins du modèle');
    request.load(endpoint, p, {color});
  }

  function setFocuses(entries) {
    committed = new URLSearchParams(location.search).get('q') || '';
    focuses = entries;
    const first = entries.find(item => item && item.value === active?.value) || entries.find(Boolean);
    if (first) inspect(first.value, first.color, first.label);
    else inspect('');
  }

  function suggest() {
    if (q.selectionStart !== q.selectionEnd) return;
    request.cancel();
    clearTimeout(timer);
    // A caret action in the submitted query is inspection, not completion.
    const unchanged = query.normalizeQuery(q.value) === query.normalizeQuery(committed);
    const pos = q.selectionStart ?? q.value.length;
    const spans = query.focusSpans(q.value);
    const index = spans.findIndex(span => pos >= span.start && pos <= span.end);
    if (unchanged && index >= 0) {
      const span = spans[index];
      const entry = focuses[index];
      if (entry || !chronological) {
        inspect(entry?.value || span.value, entry?.color, entry?.label || span.value);
        return;
      }
    }
    const ctx = query.cursorContext(q);
    if (ctx.currentTerm) body.replaceChildren();
    timer = setTimeout(() => {
      if (!ctx.currentTerm) {
        if (active) inspect(active.value, active.color, active.label);
        else inspect('');
        return;
      }
      select(null);
      completing = true;
      // Other independent focuses are not a co-occurrence context.
      const p = new URLSearchParams({infix: ctx.quoted ? ctx.currentTerm.replace(/[ \t]+/g, '_') : ctx.currentTerm});
      describe(ctx.currentTerm, 'suggestions');
      request.load('suggest.json', p, {showPivots: false});
    }, 200);
  }

  window.AlixInspect = {inspect, focus: query.focus, setFocuses, active: () => active};
  q.addEventListener('input', suggest);
  q.addEventListener('focus', suggest);
  q.addEventListener('click', suggest);
  q.addEventListener('keyup', e => {
    if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) suggest();
  });
  document.addEventListener('urlchange', () => {
    request.cancel(); clearTimeout(timer);
    committed = new URLSearchParams(location.search).get('q') || '';
    focuses = [];
    select(null);
    body.replaceChildren();
  });
})();
