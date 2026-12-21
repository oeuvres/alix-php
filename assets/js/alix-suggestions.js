(() => {
  "use strict";
  const formatInt = new Intl.NumberFormat("fr-FR");
  function termCounts(item, pivot) {
    if (!Array.isArray(item.poles)) {
      return {
        freq: Number(item.freq) || 0,
        docs: Number(item.docs) || 0,
        contexts: Number(item.contexts) || 0,
      };
    }
    const stats = pivot ? [item.poles[item.pole] || {}] : item.poles;
    return stats.reduce((sum, entry) => ({
      freq: sum.freq + (Number(entry.freq) || 0),
      docs: sum.docs + (Number(entry.docs) || 0),
      contexts: sum.contexts + (Number(entry.contexts) || 0),
    }), { freq: 0, docs: 0, contexts: 0 });
  }

  function termRow(item, poles, max, pivot, onSelect) {
    const { rank, form, html } = item;
    const counts = termCounts(item, pivot);

    const tr = document.createElement("tr");
    tr.className = "term-row";
    if (poles.length > 1 && Array.isArray(item.poles)) {
      tr.title = item.poles.map((stats, i) =>
        (poles[i]?.label ?? "") + " : "
        + formatInt.format(Number(stats.freq) || 0) + " occurrences, "
        + formatInt.format(Number(stats.contexts) || 0) + " extraits, "
        + formatInt.format(Number(stats.docs) || 0) + " textes"
        + (stats.rank ? ", rang " + formatInt.format(stats.rank) : "")
        + "."
      ).join("\n");
      tr.dataset.poles = item.poles
        .flatMap((stats, i) => stats.affiliated ? [i] : [])
        .join(" ");
    }
    else {
      tr.title = formatInt.format(counts.freq) + " occurrences, ";
      if (counts.contexts) {
        tr.title += formatInt.format(counts.contexts) + " extraits, ";
      }
      tr.title += formatInt.format(counts.docs) + " textes.";
    }
    if (pivot) {
      tr.classList.add("term-pivot");
      if (item.pole != null) tr.dataset.pole = String(item.pole);
    }

    const tdForm = document.createElement("td");
    tdForm.className = "term-form";

    if (html) {
      tdForm.innerHTML = html;
    }
    else {
      tdForm.textContent = form;
    }

    const tdRank = document.createElement("td");
    tdRank.className = "term-rank";
    if (rank && !pivot) tdRank.textContent = formatInt.format(rank) + ")";

    const tdFreq = document.createElement("td");
    tdFreq.className = "term-freq";
    tdFreq.textContent = formatInt.format(counts.freq);


    tr.append(tdRank, tdForm, tdFreq);
    tr.tabIndex = 0;
    tr.addEventListener("click", () => onSelect(form));
    tr.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(form); }
    });

    if (!pivot && max > 0) {
      tr.style.setProperty("--term-density", `${100 * counts.freq / max}%`);
    }
    return tr;
  }

  function renderTerms(json, termsTbody, onSelect, {color, showPivots = true} = {}) {
    const data = json?.data;
    const poles = Array.isArray(data?.poles) ? data.poles : [];
    const pivots = showPivots && Array.isArray(data?.pivots) ? data.pivots : [];
    const terms = Array.isArray(data?.terms) ? data.terms : [];

    if (color) termsTbody.style.setProperty("--term-color", color);
    else termsTbody.style.removeProperty("--term-color");

    if (pivots.length === 0 && terms.length === 0) {
      termsTbody.replaceChildren();
      return;
    }

    let max = -1;
    terms.forEach(item => {
      const { freq } = termCounts(item, false);
      if (max < freq) max = freq;
    });

    const frag = document.createDocumentFragment();
    pivots.forEach(item => frag.appendChild(termRow(item, poles, max, true, onSelect)));
    terms.forEach(item => frag.appendChild(termRow(item, poles, max, false, onSelect)));
    termsTbody.replaceChildren(frag);
  }
  function describe(caption, label, suffix) {
    if (!label) {
      caption.textContent = suffix;
      return;
    }
    const strong = document.createElement("b");
    strong.textContent = label;
    caption.replaceChildren(strong, " : " + suffix);
  }

  function requester(body, onSelect) {
    let controller;
    return {
      cancel() { controller?.abort(); body.removeAttribute("aria-busy"); },
      async load(endpoint, params, options) {
        controller?.abort();
        const request = controller = new AbortController();
        body.replaceChildren();
        body.setAttribute("aria-busy", "true");
        try {
          const url = new URL(endpoint, new URL(window.ALIX_BASE, document.baseURI).href.replace(/\/?$/, "/"));
          url.search = params;
          const response = await fetch(url, {signal: request.signal});
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const json = await response.json();
          if (!request.signal.aborted) renderTerms(json, body, onSelect, options);
        } catch (error) {
          if (!request.signal.aborted) {
            body.replaceChildren();
            const cell = body.insertRow().insertCell();
            cell.colSpan = 3; cell.textContent = "Erreur de chargement.";
            console.error(error);
          }
        } finally {
          if (controller === request) body.removeAttribute("aria-busy");
        }
      }
    };
  }
  window.AlixSuggestions = {describe, renderTerms, requester};
})();
