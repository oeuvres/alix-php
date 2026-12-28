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
  const request = window.AlixSuggestions.requester(body, word => {
    query.insertTerm(q, word, !completing);
    q.form.requestSubmit();
  });

  function select(entry) {
    active = entry;
    document.dispatchEvent(new CustomEvent('alix:inspect', {detail: entry}));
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
    window.AlixSuggestions.describe(caption, label, chronological ? 'évolutions similaires' : 'voisins distributionnels');
    request.load(endpoint, p, {color});
  }

  function setFocuses(entries) {
    focuses = entries;
    const first = entries.find(item => item && item.value === active?.value) || entries.find(Boolean);
    if (first) inspect(first.value, first.color, first.label);
    else inspect('');
  }

  function suggest(ctx) {
    request.cancel();
    clearTimeout(timer);
    if (ctx.unchanged && ctx.focusIndex >= 0) {
      const entry = focuses[ctx.focusIndex];
      if (entry || !chronological) {
        inspect(entry?.value || ctx.focus.value, entry?.color, entry?.label || ctx.focus.value);
        return;
      }
    }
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
      const p = new URLSearchParams({infix: ctx.infix});
      window.AlixSuggestions.describe(caption, ctx.currentTerm, 'suggestions');
      request.load('suggest.json', p, {showPivots: false});
    }, 200);
  }

  window.AlixInspect = {inspect, focus: query.focus, setFocuses, active: () => active};
  query.watchCaret(q, suggest);
  document.addEventListener('urlchange', () => {
    request.cancel(); clearTimeout(timer);
    focuses = [];
    select(null);
    body.replaceChildren();
  });
})();
