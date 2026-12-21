(() => {
  "use strict";
  const root = document.querySelector('[data-neighbors]');
  // Scripts are deferred, so the template is already parsed.
  const q = document.getElementById('alix-q');
  const body = document.getElementById('alix-terms-body');
  const caption = document.getElementById('alix-terms-caption');
  if (!root || !q || !body || !caption) return;
  const endpoint = root.dataset.neighbors;
  const query = window.AlixQuery;
  let completing = false;
  let timer;
  const request = window.AlixSuggestions.requester(body, word => {
    query.insertTerm(q, word, !completing);
    q.form.requestSubmit();
  });
  function inspect(value) {
    clearTimeout(timer);
    completing = false;
    const params = new URLSearchParams(location.search);
    const p = new URLSearchParams();
    for (const key of ['model', 'ftext', 'fyear', 'type', 't']) {
      for (const v of params.getAll(key)) p.append(key, v);
    }
    p.set('terms', '20');
    if (!value) { request.cancel(); body.replaceChildren(); caption.textContent = 'Sélectionner un mot'; return; }
    p.set('q', value);
    caption.textContent = 'Voisins de : ' + value;
    request.load(endpoint, p);
  }
  function suggest() {
    request.cancel(); clearTimeout(timer);
    body.replaceChildren();
    timer = setTimeout(() => {
      const ctx = query.cursorContext(q);
      if (!ctx.currentTerm) return;
      completing = true;
      const p = new URLSearchParams({infix: ctx.quoted ? ctx.currentTerm.replace(/[ \t]+/g, '_') : ctx.currentTerm});
      if (ctx.qWithoutCurrentTerm) p.set('q', ctx.qWithoutCurrentTerm);
      caption.textContent = 'Suggestions pour ' + ctx.currentTerm;
      request.load('suggest.json', p);
    }, 200);
  }
  function literal(form) { return /\s/.test(form) ? '"' + form + '"' : form; }
  function focus(forms) { return forms.length > 1 ? '(' + forms.map(literal).join(' ') + ')' : literal(forms[0] || ''); }
  window.AlixInspect = {inspect, focus};
  q.addEventListener('input', suggest);
  q.addEventListener('click', suggest);
  q.addEventListener('keyup', e => { if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) suggest(); });
  document.addEventListener('urlchange', () => { request.cancel(); clearTimeout(timer); });
})();
