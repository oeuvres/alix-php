(function () {
  "use strict";

  const form = document.getElementById("alix-form");
  const histoSvg = document.getElementById("alix-histo") || document.getElementById("histo");
  const yearBar = document.getElementById("year-bar");
  const q = document.getElementById("alix-q");
  const results = document.getElementById("alix-results");
  const submit = document.getElementById("alix-submit");
  const reset = document.getElementById("alix-reset");
  const domainsBar = document.getElementById("domains-bar");
  const termsTbody = document.getElementById("alix-terms-body");
  const termsCaption = document.getElementById("alix-terms-caption");
  const yearEnd = document.getElementById("year-end");
  const yearStart = document.getElementById("year-start");

  if (!form || !q || !results || !window.ALIX_BASE) return;
  const ALIX_BASE = new URL(window.ALIX_BASE, document.baseURI).href.replace(/\/?$/, "/");

  const RESULT_OPTION_SELECTOR = [
    "select[name='sort']",
    "input[name='docs']",
    "input[name='snippets']",
    "input[name='slop']",
    "input[name='ctx']",
  ].join(",");

  const TERM_LIST_OPTION_SELECTOR = [
    "select[name='tflag']",
    "select[name='tsort']",
    "input[name='specif']",
  ].join(",");

  // Subset of result options that also affect terms.json and suggest.json
  // (windowing parameters around the q anchor).
  const TERM_OPTION_NAMES = ["ctx", "slop"];

  // Subset of result options that affect chronosnips.json. Currently only slop
  // (chrono spans-per-year depends on the SpanNearQuery width).
  const CHRONO_OPTION_NAMES = ["slop"];

  // Result options that alter document matching rather than presentation.
  // Their committed changes create navigable history entries.
  const SEARCH_OPTION_NAMES = ["slop"];

  const resultOptionDefaults = new WeakMap();
  const termListOptionDefaults = new WeakMap();

  const formatInt = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  });

  let minYear = null;
  let maxYear = null;

  let histo = null;
  let chronoCtrl = null;
  let chronoTimer = 0;
  let resultsCtrl = null;
  let termsCtrl = null;
  let termsTimer = 0;
  let updatingControls = false;
  let yearTimer = 0;

  // Boot: dynamic import to load the AlixHisto ES module from a classic
  // script context, then fetch metadata, then wire everything.
  (async function boot() {
    try {
      const script = document.currentScript
        || document.querySelector("script[src*='alix-search.js']");
      const histoUrl = new URL("./alix-histo.js", script?.src || location.href).href;
      let AlixHisto = null;
      if (histoSvg && yearStart && yearEnd) {
        try {
          const r = await fetch(ALIX_BASE);
          if (!r.ok) throw new Error("HTTP " + r.status);
          const info = await r.json();
          const year = info?.fields?.year;
          if (Number.isFinite(year?.min) && Number.isFinite(year?.max) && year.max >= year.min) {
            minYear = Math.round(year.min);
            maxYear = Math.round(year.max);
            yearStart.min = yearEnd.min = String(minYear);
            yearStart.max = yearEnd.max = String(maxYear);
            AlixHisto = (await import(histoUrl)).AlixHisto;
          }
        } catch (err) {
          console.warn("[alix-search] chronology unavailable:", err);
        }
      }
      if (yearBar) yearBar.hidden = !AlixHisto;
      if (!AlixHisto) {
        minYear = maxYear = null;
        if (yearStart) yearStart.disabled = true;
        if (yearEnd) yearEnd.disabled = true;
        const dateSort = document.querySelector("select[name='sort'] option[value='date']");
        if (dateSort) dateSort.disabled = true;
      }
      rememberResultOptionDefaults();
      rememberTermListOptionDefaults();
      readLocationIntoControls();
      if (AlixHisto) initHisto(AlixHisto);
      initQ();
      initDomains();
      initOptions();
      initTermListOptions();
      initReset();
      initForm();

      scheduleTermsFetch(false);
      scheduleChronoFetch();
      loadResults();
    } catch (err) {
      results.textContent = "Initialisation de la recherche impossible.";
      console.error("[alix-search] boot failed:", err);
    }
  })();

  // Live update of --range-progress while dragging. The reset path
  // (resetAll) updates it explicitly, so no form-reset listener is needed.
  document.querySelectorAll('input[type="range"]').forEach((input) => {
    updateRangeProgress(input);
    input.addEventListener("input", () => updateRangeProgress(input));
  });

  /**
   * Appends date-range and domain filter parameters to p. Parameters are omitted
   * when they equal the corpus-wide defaults. Always called, including when q
   * is empty, so results.html can render the filtered corpus without an
   * anchor.
   *
   * @param {URLSearchParams} p
   */
  function appendFilters(p) {
    const ys = parseInt(yearStart?.value, 10);
    const ye = parseInt(yearEnd?.value, 10);
    if (minYear !== null && Number.isFinite(ys) && ys !== minYear) {
      p.set("start", String(ys));
    }
    if (maxYear !== null && Number.isFinite(ye) && ye !== maxYear) {
      p.set("end", String(ye));
    }
    document
      .querySelectorAll("#domains-bar input[name='t']:checked")
      .forEach(input => {
        p.append("t", input.value);
      });
  }

  /**
   * Appends result-display options (sort, docs, snippets, slop, ctx) to p.
   *
   * @param {URLSearchParams} p
   * @param {boolean} [omitDefaults=false]
   */
  function appendResultOptions(p, omitDefaults = false) {
    resultOptionControls().forEach(control => {
      if (!control.name || control.disabled || control.value === "") return;
      if (
        omitDefaults
        && resultOptionDefaults.get(control) === control.value
      ) {
        return;
      }
      p.set(control.name, control.value);
    });
  }

  /**
   * Appends term-list options (tflag, tsort, specif) to p. Defaults may be omitted
   * when serialising browser-location state, but request URLs should keep
   * them explicit.
   *
   * @param {URLSearchParams} p
   * @param {boolean} [omitDefaults=false]
   */
  function appendTermListOptions(p, omitDefaults = false) {
    termListOptionControls().forEach(control => {
      if (!control.name || control.disabled || control.value === "") return;
      if (
        omitDefaults
        && termListOptionDefaults.get(control) === control.value
      ) {
        return;
      }
      p.set(control.name, control.value);
    });
  }

  /**
   * Appends term-windowing parameters (slop, ctx) listed in TERM_OPTION_NAMES
   * to p. These widen SpanNearQuery and define the co-occurrence window for
   * terms.json and suggest.json; callers should only invoke this when a q
   * anchor is being sent.
   *
   * @param {URLSearchParams} p
   */
  function appendTermOptions(p) {
    TERM_OPTION_NAMES.forEach(name => {
      const control = document.querySelector("input[name='" + name + "']");
      if (control && !control.disabled && control.value !== "") {
        p.set(name, control.value);
      }
    });
  }

  /**
   * Returns the editable query unit under the caret and the query without
   * that unit. Inside an open double quote, the complete quoted expression
   * is the editable unit rather than only the last whitespace-delimited word.
   *
   * @returns {{
   *   currentTerm: string,
   *   qWithoutCurrentTerm: string,
   *   quoted: boolean
   * }}
   */
  function cursorContext() {
    const value = q.value;
    const pos = q.selectionStart ?? value.length;
    const context = queryUnitAt(value, pos);
    const currentTerm = value
      .slice(context.contentStart, context.contentEnd)
      .trim();
    const qWithoutCurrentTerm = normalizeQuery(
      value.slice(0, context.replaceStart)
      + " "
      + value.slice(context.replaceEnd)
    );
    return {
      currentTerm,
      qWithoutCurrentTerm,
      quoted: context.quoted,
    };
  }

  /**
   * Fetches chronosnips.json for the current query and the current slop. Year
   * bounds are NOT sent: the histogram shows the corpus-wide distribution,
   * not the filtered one. Aborts any in-flight chrono request.
   */
  function fetchChrono() {
    if (!histo) return;

    const p = new URLSearchParams();
    const query = normalizeQuery(q.value);
    if (query) p.set("q", query);
    CHRONO_OPTION_NAMES.forEach(name => {
      const control = document.querySelector("input[name='" + name + "']");
      if (control && !control.disabled && control.value !== "") {
        p.set(name, control.value);
      }
    });

    if (chronoCtrl) chronoCtrl.abort();
    chronoCtrl = new AbortController();

    fetch(
      ALIX_BASE + "chronosnips.json" + paramsSuffix(p),
      { signal: chronoCtrl.signal }
    )
      .then(r => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(json => renderHisto(json))
      .catch(err => {
        if (err.name !== "AbortError") {
          console.error("[alix-search] chrono failed:", err);
        }
      });
  }

  /**
   * Fetches either:
   * - suggest.json when suggestion mode is requested and the caret is in a
   *   non-empty word or quoted expression;
   * - terms.json otherwise.
   *
   * @param {boolean} suggest
   */
  function fetchTerms(suggest) {
    const ctx = cursorContext();
    const p = new URLSearchParams();
    let endpoint;

    if (suggest && ctx.currentTerm) {
      const query = ctx.qWithoutCurrentTerm;
      const infix = ctx.quoted
        ? ctx.currentTerm.replace(/[ \t]+/g, "_")
        : ctx.currentTerm;

      renderTermsCaption(ctx.currentTerm, query);
      endpoint = "suggest.json";
      p.set("infix", infix);
      if (query) p.set("q", query);
    }
    else {
      const query = normalizeQuery(q.value);
      endpoint = "terms.json";
      renderTermsCaption(null, query);
      if (query) p.set("q", query);
    }

    appendFilters(p);
    if (endpoint === "terms.json") appendTermListOptions(p);
    if (p.has("q")) appendTermOptions(p);

    if (termsCtrl) termsCtrl.abort();
    termsCtrl = new AbortController();

    fetch(
      ALIX_BASE + endpoint + paramsSuffix(p),
      { signal: termsCtrl.signal }
    )
      .then(r => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(json => renderTerms(json))
      .catch(err => {
        if (err.name !== "AbortError") {
          console.error("[alix-search] terms failed:", err);
        }
      });
  }

  /** Adapt relative document links in servlet HTML to the host application. */
  function rewriteDocumentLinks(root) {
    if (typeof window.ALIX_DOCUMENT_URL !== "function") return;
    for (const element of root.querySelectorAll("a[href], [data-href]")) {
      for (const attribute of ["href", "data-href"]) {
        const value = element.getAttribute(attribute);
        if (!value) continue;
        if (attribute === "href" && value.startsWith("?")) {
          const pagination = new URL(value, location.href);
          if (pagination.searchParams.has("from")) {
            const current = locationParamsFromControls();
            for (const key of new Set(pagination.searchParams.keys())) {
              current.delete(key);
              for (const entry of pagination.searchParams.getAll(key)) current.append(key, entry);
            }
            element.setAttribute(attribute, paramsSuffix(current) + pagination.hash);
          }
          continue;
        }
        if (/^(?:[a-z][a-z0-9+.-]*:|[/?#])/i.test(value)) continue;
        const match = /^([^?#]+)(.*)$/.exec(value);
        if (!match || /\//.test(match[1]) || [".", ".."].includes(match[1])) continue;
        let slug;
        try { slug = decodeURIComponent(match[1]); }
        catch { continue; }
        if (/[\/\\]/.test(slug) || [".", ".."].includes(slug)) continue;
        element.setAttribute(attribute, window.ALIX_DOCUMENT_URL(slug) + match[2]);
      }
    }
  }

  function appendHtml(target, html) {
    if (typeof window.ALIX_DOCUMENT_URL !== "function") {
      target.insertAdjacentHTML("beforeend", html);
      return;
    }
    const template = document.createElement("template");
    template.innerHTML = html;
    rewriteDocumentLinks(template.content);
    target.append(template.content);
  }

  /**
   * Flushes as much HTML as possible from the streaming buffer into target.
   * Splits on <!--ALIX-FLUSH--> markers first, then on complete </article>
   * boundaries. On finalFlush, appends any remaining buffer unconditionally.
   *
   * @param {Element} target
   * @param {string} buffer
   * @param {boolean} finalFlush
   * @returns {string} unconsumed remainder
   */
  function flushHtmlBuffer(target, buffer, finalFlush) {
    const marker = "<!--ALIX-FLUSH-->";
    let pos = buffer.indexOf(marker);

    while (pos !== -1) {
      appendHtml(target, buffer.slice(0, pos));
      buffer = buffer.slice(pos + marker.length);
      pos = buffer.indexOf(marker);
    }

    const articleEnd = buffer.lastIndexOf("</article>");
    if (articleEnd !== -1) {
      const cut = articleEnd + "</article>".length;
      appendHtml(target, buffer.slice(0, cut));
      buffer = buffer.slice(cut);
    }

    if (finalFlush && buffer) {
      appendHtml(target, buffer);
      return "";
    }

    return buffer;
  }

  /**
   * Finds or creates the output element displaying the value of a range
   * input.
   *
   * @param {HTMLInputElement} input
   * @returns {HTMLOutputElement}
   */
  function getRangeOutput(input) {
    if (!input.id) {
      input.id = input.name
        ? "alix-" + input.name
        : "alix-range-" + Math.random().toString(36).slice(2);
    }

    let output = document.querySelector(
      "output[for='" + CSS.escape(input.id) + "']"
    );
    if (output) return output;

    output = document.createElement("output");
    output.setAttribute("for", input.id);
    output.className = "range-value";
    input.after(" ", output);
    return output;
  }

  /**
   * Attaches submit and popstate handlers to the form. Enter inside the
   * single-line input is routed here by the browser's default form behavior.
   * Submitting commits the query, so the term list is refreshed in
   * neighborhood mode (suggest=false): the word being edited is no longer
   * offered as an infix suggestion, only co-occurring terms for the whole q.
   */
  function initForm() {
    if (!form) return;

    form.addEventListener("submit", ev => {
      ev.preventDefault();
      writeLocationFromControls(true);
      scheduleChronoFetch();
      scheduleTermsFetch(false);
      loadResults();
    });

    window.addEventListener("popstate", () => {
      clearTimeout(yearTimer);
      updatingControls = true;
      try {
        readLocationIntoControls();
      }
      finally {
        updatingControls = false;
      }

      scheduleTermsFetch(false);
      scheduleChronoFetch();
      loadResults();
    });
  }

  /**
   * Builds the AlixHisto and wires its year-input round-trip. The histo's
   * setRange dispatches a "change" event on each year input, so the
   * existing yearStart/yearEnd "change" listener installed below handles
   * all range commits.
   *
   * @param {Function} AlixHisto class constructor
   */
  function initHisto(AlixHisto) {
    if (!histoSvg) return;

    histo = new AlixHisto(histoSvg, yearStart, yearEnd, {
      min: minYear,
      max: maxYear,
      step1: 10,
      step2: 5,
    });

    const s = parseInt(yearStart.value, 10);
    const e = parseInt(yearEnd.value, 10);
    if (Number.isFinite(s) && Number.isFinite(e)) {
      histo.setRange(s, e);
    }

    yearStart.addEventListener("change", onYearInputChange);
    yearEnd.addEventListener("change", onYearInputChange);
  }

  /**
   * Initialises result options: visible range values, URL sync, and the
   * common change hook.
   */
  function initOptions() {
    resultOptionControls().forEach(control => {
      if (control.matches("input[type='range']")) {
        updateRangeOutput(control);
        control.addEventListener(
          "input",
          () => updateRangeOutput(control)
        );
      }
      control.addEventListener("change", onResultOptionChange);
    });
  }

  /**
   * Initialises terms.json-only options: URL sync and alix-terms reload.
   */
  function initTermListOptions() {
    termListOptionControls().forEach(control => {
      control.addEventListener("change", onTermListOptionChange);
    });
  }

  /**
   * Wires the query input. Suggest vs terms is decided by caret position
   * inside fetchTerms. Enter finalizes an unquoted word with a trailing
   * space before the form's default submit reads the value.
   */
  function initQ() {
    q.addEventListener("input", () => {
      scheduleTermsFetch(true);
    });

    q.addEventListener("focus", () => scheduleTermsFetch(true));
    q.addEventListener("click", () => scheduleTermsFetch(true));

    q.addEventListener("keydown", ev => {
      if (ev.key !== "Enter") return;

      const value = q.value;
      const pos = q.selectionStart ?? value.length;
      const context = queryUnitAt(value, pos);

      if (context.quoted) return;

      const start = context.contentStart;
      const end = context.contentEnd;
      if (end === start) return;
      if (isWordBoundary(value[end] ?? "")) return;

      q.value = value.slice(0, end) + " " + value.slice(end);
      const newPos = end + 1;
      q.setSelectionRange(newPos, newPos);
    });

    q.addEventListener("keyup", ev => {
      if (
        ["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)
      ) {
        scheduleTermsFetch(true);
      }
    });
  }

  /**
   * Wires the reset button.
   */
  function initReset() {
    if (!reset) return;

    reset.addEventListener("click", ev => {
      ev.preventDefault();
      resetAll();
    });
  }

  /**
   * Wires domain checkboxes.
   */
  function initDomains() {
    domainsBar?.addEventListener("change", ev => {
      if (!ev.target.matches("input[name='t']")) return;
      if (updatingControls) return;

      writeLocationFromControls(true);
      scheduleTermsFetch(false);
      loadResults();
    });
  }

  /**
   * Replaces the query unit under the caret with a suggested term. A term
   * selected while editing a quoted expression, or any suggestion containing
   * spaces, is inserted as a closed quoted expression so SpanQueryParser
   * resolves it as one MWE term.
   *
   * @param {string} word
   */
  function insertTerm(word) {
    const value = q.value;
    const pos = q.selectionStart ?? value.length;
    const context = queryUnitAt(value, pos);
    const normalizedWord = word.replaceAll("_", " ");
    const term = context.quoted || normalizedWord.includes(" ")
      ? '"' + normalizedWord + '"'
      : normalizedWord;
    const suffix = value.slice(context.replaceEnd);
    const separator = suffix === "" || !isWordBoundary(suffix[0])
      ? " "
      : "";

    q.value = value.slice(0, context.replaceStart)
      + term
      + separator
      + suffix;

    const newPos = context.replaceStart
      + term.length
      + separator.length;

    q.setSelectionRange(newPos, newPos);
    q.focus();

    writeLocationFromControls(true);
    scheduleTermsFetch(false);
    scheduleChronoFetch();
    loadResults();
  }

  /**
   * Tests whether the current text selection intersects an element.
   *
   * @param {Node} element
   * @returns {boolean}
   */
  function isSelectionActive(element) {
    const selection = window.getSelection();
    if (
      !selection
      || selection.isCollapsed
      || selection.rangeCount === 0
    ) {
      return false;
    }
    return selection.getRangeAt(0).intersectsNode(element);
  }

  /**
   * Returns true if c delimits an unquoted query word.
   *
   * @param {string} c
   * @returns {boolean}
   */
  function isWordBoundary(c) {
    return /[\s,;()"]/.test(c);
  }

  /**
   * Fetches results.html and streams it into #alix-results.
   */
  async function loadResults() {
    if (!results) return;

    if (resultsCtrl) resultsCtrl.abort();
    const controller = resultsCtrl = new AbortController();

    const p = paramsFromControls();
    const url = ALIX_BASE + "results.html" + paramsSuffix(p);

    results.replaceChildren();
    results.setAttribute("aria-busy", "true");
    if (submit) submit.disabled = true;

    try {
      const r = await fetch(url, {
        signal: controller.signal,
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      await streamHtmlInto(results, r, controller.signal);
    }
    catch (err) {
      if (err.name !== "AbortError") {
        results.textContent = "Erreur de recherche.";
        console.error("[alix-search] results failed:", err);
      }
    }
    finally {
      if (resultsCtrl === controller) {
        results.removeAttribute("aria-busy");
        if (submit) submit.disabled = false;
      }
    }
  }

  /**
   * Collapses runs of inline separators into a single space and trims.
   *
   * @param {string} s
   * @returns {string}
   */
  function normalizeQuery(s) {
    return s.replace(/[ \t,;]+/g, " ").trim();
  }

  /**
   * Common hook for result-display option changes.
   *
   * @param {Event} [ev]
   */
  function onResultOptionChange(ev) {
    if (updatingControls) return;

    const name = ev?.target?.name;
    const pushHistory = SEARCH_OPTION_NAMES.includes(name)
      || queryDiffersFromLocation();

    writeLocationFromControls(pushHistory);
    loadResults();

    if (TERM_OPTION_NAMES.includes(name)) {
      scheduleTermsFetch(false);
    }

    if (CHRONO_OPTION_NAMES.includes(name)) {
      scheduleChronoFetch();
    }
  }

  /**
   * Common hook for terms.json-only option changes.
   */
  function onTermListOptionChange() {
    if (updatingControls) return;

    writeLocationFromControls(false);
    scheduleTermsFetch(false);
  }

  /**
   * Reacts to a committed year-range change.
   */
  function onYearInputChange() {
    if (updatingControls) return;

    clearTimeout(yearTimer);
    yearTimer = setTimeout(() => {
      yearTimer = 0;
      writeLocationFromControls(true);
      scheduleTermsFetch(false);
      loadResults();
    }, 0);
  }

  /**
   * Opens a URL in the current tab or in a new tab.
   *
   * @param {string|undefined|null} href
   * @param {boolean} newTab
   */
  function openLink(href, newTab) {
    if (!href) return;

    if (newTab) {
      window.open(href, "_blank", "noopener");
    }
    else {
      window.location.assign(href);
    }
  }

  /**
   * Builds URL parameters from the current controls.
   *
   * @returns {URLSearchParams}
   */
  function paramsFromControls() {
    const p = new URLSearchParams();
    const query = normalizeQuery(q.value);

    if (query) p.set("q", query);
    appendFilters(p);
    appendResultOptions(p);
    const from = new URLSearchParams(location.search).get("from");
    if (from !== null && /^\d+$/.test(from)) p.set("from", from);

    return p;
  }

  /**
   * Builds canonical browser-location parameters. Result options equal to
   * their form defaults are omitted, while request parameters remain fully
   * explicit through paramsFromControls().
   *
   * @returns {URLSearchParams}
   */
  function locationParamsFromControls() {
    const p = new URLSearchParams();
    const query = normalizeQuery(q.value);

    if (query) p.set("q", query);
    appendFilters(p);
    appendResultOptions(p, true);
    appendTermListOptions(p, true);

    return p;
  }

  /**
   * Returns a URL query suffix.
   *
   * @param {URLSearchParams} p
   * @returns {string}
   */
  function paramsSuffix(p) {
    const s = p.toString();
    return s ? "?" + s : "";
  }

  /**
   * Tests whether the editable query differs from the query represented by
   * the current history entry.
   *
   * @returns {boolean}
   */
  function queryDiffersFromLocation() {
    const p = new URLSearchParams(location.search);
    return normalizeQuery(q.value)
      !== normalizeQuery(p.get("q") ?? "");
  }

  /**
   * Reads the current URL search string into the controls.
   */
  function readLocationIntoControls() {
    const p = new URLSearchParams(location.search);
    q.value = p.get("q") ?? "";

    const start = readYearParam(p, "start", minYear);
    const end = readYearParam(p, "end", maxYear);

    if (yearStart && minYear !== null) yearStart.value = start;
    if (yearEnd && maxYear !== null) yearEnd.value = end;

    document
      .querySelectorAll("#domains-bar input[name='t']")
      .forEach(input => {
        input.checked = p.getAll("t").includes(input.value);
      });

    readResultOptions(p);
    readTermListOptions(p);
    syncPresetRanges();
    updateRangeOutputs();

    if (histo) histo.setRange(start, end);
    form.dispatchEvent(new CustomEvent("urlchange", {
      bubbles: true, detail: { url: new URL(location.href) }
    }));
  }

  /**
   * Reads result-display options from URL parameters.
   *
   * @param {URLSearchParams} p
   */
  function readResultOptions(p) {
    resultOptionControls().forEach(control => {
      if (!control.name) return;

      if (!p.has(control.name)) {
        resetControl(control);
        return;
      }

      const value = p.get(control.name);

      if (
        control.matches(
          "input[type='range'], input[type='number']"
        )
      ) {
        let n = Number(value);
        if (!Number.isFinite(n)) return;

        if (control.min !== "") {
          n = Math.max(Number(control.min), n);
        }
        if (control.max !== "") {
          n = Math.min(Number(control.max), n);
        }

        if (control.matches("input[type='range']")) {
          setRangeValue(control, n);
        }
        else {
          control.value = String(n);
        }
      }
      else if (control.matches("select")) {
        const found = Array
          .from(control.options)
          .some(option => !option.disabled && option.value === value);
        if (found) control.value = value;
      }
      else {
        control.value = value;
      }
    });
  }

  /**
   * Reads terms.json-only options from URL parameters.
   *
   * @param {URLSearchParams} p
   */
  function readTermListOptions(p) {
    termListOptionControls().forEach(control => {
      if (!control.name) return;

      if (!p.has(control.name)) {
        resetControl(control);
        return;
      }

      const value = p.get(control.name);

      if (control.matches("input[type='number']")) {
        let n = Number(value);
        if (!Number.isFinite(n)) return;

        if (control.min !== "") {
          n = Math.max(Number(control.min), n);
        }
        if (control.max !== "") {
          n = Math.min(Number(control.max), n);
        }

        control.value = String(n);
      }
      else if (control.matches("select")) {
        const found = Array
          .from(control.options)
          .some(option => !option.disabled && option.value === value);

        if (found) control.value = value;
      }
      else {
        control.value = value;
      }
    });
  }

  /**
   * Reads a year URL parameter.
   *
   * @param {URLSearchParams} p
   * @param {string} name
   * @param {number} fallback
   * @returns {number}
   */
  function readYearParam(p, name, fallback) {
    const value = parseInt(p.get(name), 10);
    return Number.isFinite(value) && minYear !== null
      ? Math.max(minYear, Math.min(maxYear, value)) : fallback;
  }

  /**
   * Captures result-option defaults.
   */
  function rememberResultOptionDefaults() {
    resultOptionControls().forEach(control => {
      resultOptionDefaults.set(control, control.value);
    });
  }

  /**
   * Captures terms.json-only option defaults.
   */
  function rememberTermListOptionDefaults() {
    termListOptionControls().forEach(control => {
      termListOptionDefaults.set(control, control.value);
    });
  }

  /**
   * Renders chronosnips.json data into the histogram.
   *
   * @param {Object} json
   */
  function renderHisto(json) {
    if (!histo) return;

    const { col, max, rows } = rowsFromChrono(json);
    if (col) histo.setCol(col);
    histo.setData(max, rows);
  }

  /**
   * Renders the terms-table caption without interpreting query text as HTML.
   *
   * @param {string|null} infix
   * @param {string} query
   */
  function renderTermsCaption(infix, query) {
    if (infix !== null) {
      const strong = document.createElement("b");
      strong.textContent = infix;
      termsCaption.replaceChildren(
        "Suggestions pour ",
        strong
      );

      if (query) {
        const emphasis = document.createElement("i");
        emphasis.textContent = query;
        termsCaption.append(
          " dans le contexte de : ",
          emphasis
        );
      }
      return;
    }

    if (!query) {
      termsCaption.textContent = "Mots spécifiques du corpus";
      return;
    }

    const emphasis = document.createElement("i");
    emphasis.textContent = query;
    termsCaption.replaceChildren(
      "Mots dans le contexte de : ",
      emphasis
    );
  }

  /**
   * Renders terms and suggestions: the pivots of the query first, without
   * rank or meter, then the ranked terms. The data is
   * { poles?, pivots?, terms }. Co-occurrence lists carry their counts per
   * pole (term.poles[i], aligned with data.poles); the other lists carry
   * them on the term itself.
   *
   * @param {{
   *   data?: {
   *     poles?: Array<{ label: string }>,
   *     pivots?: Array<Object>,
   *     terms?: Array<Object>
   *   }
   * }} json
   */
  function renderTerms(json) {
    const data = json?.data;
    const poles = Array.isArray(data?.poles) ? data.poles : [];
    const pivots = Array.isArray(data?.pivots) ? data.pivots : [];
    const terms = Array.isArray(data?.terms) ? data.terms : [];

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
    pivots.forEach(item => frag.appendChild(termRow(item, poles, max, true)));
    terms.forEach(item => frag.appendChild(termRow(item, poles, max, false)));
    termsTbody.replaceChildren(frag);
  }

  /**
   * Resets the complete search form.
   */
  function resetAll() {
    clearTimeout(yearTimer);
    updatingControls = true;

    try {
      q.value = "";

      if (yearStart && minYear !== null) yearStart.value = String(minYear);
      if (yearEnd && maxYear !== null) yearEnd.value = String(maxYear);

      document
        .querySelectorAll("#domains-bar input[name='t']")
        .forEach(input => {
          input.checked = false;
        });

      resultOptionControls().forEach(control => {
        resetControl(control);

        if (control.matches("input[type='range']")) {
          updateRangeProgress(control);
          updateRangeOutput(control);
        }
      });

      termListOptionControls().forEach(resetControl);
      syncPresetRanges();

      if (histo) histo.setRange(minYear, maxYear);
    }
    finally {
      updatingControls = false;
    }

    writeLocationFromControls(true);
    scheduleTermsFetch(false);
    scheduleChronoFetch();
    loadResults();

    q.focus();
  }

  /**
   * Restores a control to its initial value.
   *
   * @param {HTMLInputElement|HTMLSelectElement} control
   */
  function resetControl(control) {
    if (resultOptionDefaults.has(control)) {
      control.value = resultOptionDefaults.get(control);
    }
    else if (termListOptionDefaults.has(control)) {
      control.value = termListOptionDefaults.get(control);
    }
  }

  /**
   * Returns result-option controls.
   *
   * @returns {NodeListOf<Element>}
   */
  function resultOptionControls() {
    return document.querySelectorAll(
      RESULT_OPTION_SELECTOR
    );
  }

  /**
   * Returns the counts of a term or a pivot: from the term itself in flat
   * lists, summed over the poles in co-occurrence lists, from its own pole
   * for a pivot.
   *
   * @param {Object} item term or pivot entry
   * @param {boolean} pivot true for a pivot
   * @returns {{ freq: number, docs: number, contexts: number }}
   */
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

  /**
   * Returns terms.json-only option controls.
   *
   * @returns {NodeListOf<Element>}
   */
  function termListOptionControls() {
    return document.querySelectorAll(
      TERM_LIST_OPTION_SELECTOR
    );
  }

  /**
   * Builds one row of the terms table. With several poles, the title gives
   * the counts and rank in each pole, and data-poles lists the indices of
   * the poles the term is affiliated to (score above independence); a
   * pivot carries data-pole, the index of its own pole.
   *
   * @param {Object} item term or pivot entry
   * @param {Array<{ label: string }>} poles poles of the query, maybe empty
   * @param {number} max largest term frequency, for the meter
   * @param {boolean} pivot true for a pivot: no rank, no meter
   * @returns {HTMLTableRowElement}
   */
  function termRow(item, poles, max, pivot) {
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

    const tdMeter = document.createElement("td");

    tr.append(tdRank, tdForm, tdFreq, tdMeter);
    tr.addEventListener("click", () => insertTerm(form));

    if (!pivot && max > 0) {
      const meter = document.createElement("meter");
      meter.className = "freq-meter";
      meter.min = 0;
      meter.max = max;
      meter.value = counts.freq;
      meter.textContent = Math.round(counts.freq / max) + "%";
      tdMeter.append(meter);
    }
    return tr;
  }

  /**
   * Converts a chrono response into histogram rows.
   *
   * @param {Object} json
   * @returns {{
   *   col: string|null,
   *   max: number,
   *   rows: Array
   * }}
   */
  function rowsFromChrono(json) {
    const data = json?.data;

    if (!data || !Array.isArray(data.rows)) {
      return {
        col: null,
        max: 0,
        rows: [],
      };
    }

    const cols = Array.isArray(data.cols)
      ? data.cols
      : [];

    const col = cols.includes("snippets")
      ? "snippets"
      : cols.includes("tokens")
        ? "tokens"
        : cols[0];

    if (!col) {
      return {
        col: null,
        max: 0,
        rows: [],
      };
    }

    let max = 0;

    const rows = data.rows.map(r => {
      const h = Number(r[col]) || 0;
      if (h > max) max = h;

      let label = "<b>" + String(r.value) + "</b>";

      if (r.snippets) {
        label += ", "
          + String(r.snippets)
          + " extraits ("
          + formatInt.format(r.docs)
          + " textes)";
      }

      return {
        value: r.value,
        height: h,
        label,
      };
    });

    return {
      col,
      max,
      rows,
    };
  }

  /**
   * Debounces a chronosnips.json fetch.
   */
  function scheduleChronoFetch() {
    clearTimeout(chronoTimer);
    chronoTimer = setTimeout(fetchChrono, 250);
  }

  /**
   * Debounces a terms fetch.
   *
   * @param {boolean} [suggest=false]
   */
  function scheduleTermsFetch(suggest = false) {
    clearTimeout(termsTimer);
    termsTimer = setTimeout(
      () => fetchTerms(suggest),
      200
    );
  }

  /**
   * Sets a range control value.
   *
   * @param {HTMLInputElement} input
   * @param {number|string} value
   */
  function setRangeValue(input, value) {
    input.value = value;
    updateRangeProgress(input);
  }

  /**
   * Returns the snippet associated with a mouse event.
   *
   * @param {MouseEvent} event
   * @returns {HTMLLIElement|null}
   */
  function snippetFromEvent(event) {
    const target = event.target;
    if (!(target instanceof Element)) return null;

    if (
      target.closest(
        "a, button, input, textarea, select, label"
      )
    ) {
      return null;
    }

    return target.closest("li.snippet[data-href]");
  }

  /**
   * Streams an HTML response into an element.
   *
   * @param {Element} target
   * @param {Response} response
   * @param {AbortSignal} signal
   */
  async function streamHtmlInto(target, response, signal) {
    if (!response.body) {
      appendHtml(target, await response.text());
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      if (signal.aborted) {
        throw new DOMException(
          "Aborted",
          "AbortError"
        );
      }

      const chunk = await reader.read();
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (chunk.done) break;

      buffer += decoder.decode(
        chunk.value,
        { stream: true }
      );

      buffer = flushHtmlBuffer(
        target,
        buffer,
        false
      );
    }

    buffer += decoder.decode();
    flushHtmlBuffer(target, buffer, true);
  }

  /**
   * Updates the visible value of a range input.
   *
   * @param {HTMLInputElement} input
   */
  function updateRangeOutput(input) {
    getRangeOutput(input).textContent = input.value;
  }

  /**
   * Updates all visible range values.
   */
  function syncPresetRanges() {
    document.querySelectorAll('input[type="range"][data-for]').forEach(range => {
      const target = document.getElementById(range.dataset.for);
      if (target) target.dispatchEvent(new Event("input", { bubbles: true }));
      updateRangeProgress(range);
    });
  }

  function updateRangeOutputs() {
    resultOptionControls().forEach(control => {
      if (control.matches("input[type='range']")) {
        updateRangeOutput(control);
      }
    });
  }

  /**
   * Updates the WebKit range-progress variable.
   *
   * @param {HTMLInputElement} input
   */
  function updateRangeProgress(input) {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const value = Number(input.value);

    const progress = max === min
      ? 0
      : ((value - min) / (max - min)) * 100;

    input.style.setProperty(
      "--range-progress",
      `${Math.max(0, Math.min(100, progress))}%`
    );
  }

  /**
   * Returns the query unit edited at pos. If pos is inside a quoted
   * expression, replacement bounds include its quote marks while content
   * bounds exclude them. An unmatched opening quote extends to end of input.
   *
   * @param {string} value
   * @param {number} pos
   * @returns {{
   *   contentStart: number,
   *   contentEnd: number,
   *   replaceStart: number,
   *   replaceEnd: number,
   *   quoted: boolean
   * }}
   */
  function queryUnitAt(value, pos) {
    let openQuote = -1;

    for (let i = 0; i < pos; i++) {
      if (value[i] !== '"') continue;
      openQuote = openQuote < 0 ? i : -1;
    }

    if (openQuote >= 0) {
      const closeQuote = value.indexOf('"', pos);
      const contentEnd = closeQuote < 0
        ? value.length
        : closeQuote;

      return {
        contentStart: openQuote + 1,
        contentEnd,
        replaceStart: openQuote,
        replaceEnd: closeQuote < 0
          ? value.length
          : closeQuote + 1,
        quoted: true,
      };
    }

    const [start, end] = wordBoundsAt(value, pos);

    return {
      contentStart: start,
      contentEnd: end,
      replaceStart: start,
      replaceEnd: end,
      quoted: false,
    };
  }

  /**
   * Returns offsets bounding the word containing pos.
   *
   * @param {string} value
   * @param {number} pos
   * @returns {[number, number]}
   */
  function wordBoundsAt(value, pos) {
    let start = pos;

    while (
      start > 0
      && !isWordBoundary(value[start - 1])
    ) {
      start--;
    }

    let end = pos;

    while (
      end < value.length
      && !isWordBoundary(value[end])
    ) {
      end++;
    }

    return [start, end];
  }

  /**
   * Serialises current controls into the URL unless it is already current.
   *
   * @param {boolean} pushHistory
   * @returns {boolean} true when the URL was changed
   */
  function writeLocationFromControls(pushHistory) {
    const p = locationParamsFromControls();
    const url = location.pathname
      + paramsSuffix(p)
      + location.hash;
    const current = location.pathname
      + location.search
      + location.hash;

    const changed = url !== current;
    if (changed) {
      if (pushHistory) history.pushState(null, "", url);
      else history.replaceState(null, "", url);
    }
    form.dispatchEvent(new CustomEvent("urlchange", {
      bubbles: true, detail: { url: new URL(location.href) }
    }));
    return changed;
  }

  document.addEventListener("click", event => {
    const snippet = snippetFromEvent(event);
    if (!snippet) return;
    if (isSelectionActive(snippet)) return;

    openLink(
      snippet.dataset.href,
      event.ctrlKey || event.metaKey
    );
  });

  document.addEventListener("auxclick", event => {
    const snippet = snippetFromEvent(event);
    if (!snippet) return;
    if (isSelectionActive(snippet)) return;

    event.preventDefault();
    openLink(snippet.dataset.href, true);
  });

  document.addEventListener("click", async event => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest("a.snippets-more");
    if (!link) return;

    if (
      event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.button !== 0
    ) {
      return;
    }

    event.preventDefault();

    const article = link.closest("article.result");
    const currentOl = article?.querySelector("ol.snippets");
    if (!currentOl) return;

    if (link.classList.contains("loaded")) {
      link._expandedOl = currentOl;
      currentOl.replaceWith(link._collapsedOl);
      link.classList.remove("loaded");
      return;
    }

    if (link._expandedOl) {
      link._collapsedOl = currentOl;
      currentOl.replaceWith(link._expandedOl);
      link.classList.add("loaded");
      return;
    }

    article.classList.add("loading");

    const orig = new URL(link.href, document.baseURI);
    const docname = decodeURIComponent(orig.pathname.split("/").pop());
    const fetchUrl = new URL(
      "snippets.html" + orig.search,
      ALIX_BASE
    );
    fetchUrl.searchParams.set("docname", docname);

    try {
      const res = await fetch(fetchUrl, {
        headers: {
          Accept: "text/html",
        },
      });

      if (!res.ok) throw new Error(res.status);

      const doc = new DOMParser().parseFromString(
        await res.text(),
        "text/html"
      );

      const fresh =
        doc.querySelector(
          `#${CSS.escape(article.id)} ol.snippets`
        )
        ?? doc.querySelector("ol.snippets");

      if (!fresh) {
        throw new Error(
          "no ol.snippets in response"
        );
      }

      rewriteDocumentLinks(fresh);
      link._collapsedOl = currentOl;
      currentOl.replaceWith(fresh);
      link.classList.add("loaded");
    }
    catch {
      window.location = link.href;
    }
    finally {
      article.classList.remove("loading");
    }
  });
}());