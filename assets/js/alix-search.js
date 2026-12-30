(function () {
  "use strict";

  const form = document.getElementById("alix-form");
  const histoSvg = document.getElementById("alix-histo") || document.getElementById("histo");
  const yearBar = document.getElementById("year-bar");
  const q = document.getElementById("alix-q");
  const results = document.getElementById("alix-results");
  const pager = document.getElementById("alix-results-pager");
  const prevPage = pager?.querySelector("[data-page='prev']");
  const nextPage = pager?.querySelector("[data-page='next']");
  const pageStatus = pager?.querySelector("[role='status']");
  const submit = document.getElementById("alix-submit");
  const reset = document.getElementById("alix-reset");
  const domainsBar = document.getElementById("domains-bar");
  const termsTbody = document.getElementById("alix-terms-body");
  const termsCaption = document.getElementById("alix-terms-caption");
  const yearEnd = document.getElementById("year-end");
  const yearStart = document.getElementById("year-start");

  if (!form || !q || !results || !window.ALIX_BASE) return;
  const ALIX_BASE = new URL(window.ALIX_BASE, document.baseURI).href.replace(/\/?$/, "/");

  const ROWS = 100;
  const MAX_ROWS = 10000;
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
  let pageParams = null;
  let nextOffset = null;
  const {normalizeQuery, watchCaret} = window.AlixQuery;
  let completing = false;
  const termRequest = window.AlixSuggestions.requester(termsTbody, word => {
    window.AlixQuery.insertTerm(q, word, !completing);
    writeLocationFromControls(true);
    scheduleTermsFetch(false);
    scheduleChronoFetch();
    loadResults();
  });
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
      prevPage?.addEventListener("click", () => {
        if (pageParams) goToPage(Math.max(0,
          Number(pageParams.get("from")) - Number(pageParams.get("rows"))));
      });
      nextPage?.addEventListener("click", () => goToPage(nextOffset));

      scheduleTermsFetch(false);
      scheduleChronoFetch();
      loadResults();
    } catch (err) {
      results.textContent = "Initialisation de la recherche impossible.";
      console.error("[alix-search] boot failed:", err);
    }
  })();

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
    const ctx = window.AlixQuery.cursorContext(q);
    const p = new URLSearchParams();
    let endpoint;

    if (suggest && ctx.currentTerm) {
      const query = ctx.qWithoutCurrentTerm;
      renderTermsCaption(ctx.currentTerm, query);
      endpoint = "suggest.json";
      p.set("infix", ctx.infix);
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

    completing = endpoint === "suggest.json";
    termRequest.load(endpoint, p);

  }

  /** Adapt relative document links in servlet HTML to the host application. */
  function rewriteDocumentLinks(root) {
    if (typeof window.ALIX_DOCUMENT_URL !== "function") return;
    for (const element of root.querySelectorAll("a[href], [data-href]")) {
      for (const attribute of ["href", "data-href"]) {
        const value = element.getAttribute(attribute);
        if (!value) continue;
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
   * Passages uses the same caret classification as the other tools.
   * For a committed query, the context is the whole span query, not one
   * independent focus.
   */
  function initQ() {
    watchCaret(q, intent => scheduleTermsFetch(intent.completion));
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
   * Displays the current page interval and uses the servlet continuation as
   * the authority for whether another page exists (including ranking limits).
   * The first statshits paragraph supplies the exact total; the last is time.
   */
  function renderPager(p) {
    const continuation = results.querySelector(".next-results");
    const link = continuation?.querySelector("a[data-from]");
    const from = Number(p.get("from"));
    const count = results.querySelectorAll(":scope > article.result").length;
    const match = results.querySelector(":scope > p.statshits")?.textContent
      .match(/^\s*(\d+)(?:\s*\/\s*(\d+))?(?:\s|$)/);
    const total = match ? Number(match[2] ?? match[1]) : null;
    const offset = Number(link?.dataset.from);
    nextOffset = Number.isSafeInteger(offset) && offset > from && offset <= 2147483647
      ? offset : null;

    // Keep the effective options transmitted by the servlet (e.g. idfexp
    // and snippets, which may have come from cookies) for further pages.
    pageParams = new URLSearchParams(p);
    if (nextOffset !== null && link.getAttribute("href")?.startsWith("?")) {
      const effective = new URLSearchParams(link.getAttribute("href"));
      for (const name of new Set(effective.keys())) {
        if (name === "from") continue;
        pageParams.delete(name);
        for (const value of effective.getAll(name)) pageParams.append(name, value);
      }
    }
    if (!pager) return;
    continuation?.remove();
    prevPage.disabled = from === 0;
    nextPage.disabled = nextOffset === null;
    const first = count ? from + 1 : 0;
    const last = count ? from + count : 0;
    pageStatus.textContent = `${formatInt.format(first)}–${formatInt.format(last)}`
      + (total === null ? "" : ` / ${formatInt.format(total)}`);
    if (count && nextOffset === null && total !== null && from + count < total) {
      pageStatus.textContent += " (limite atteinte)";
    }
    pager.hidden = from === 0 && nextOffset === null
      && (total === null || count >= total);
  }

  /**
   * Navigates within the committed search, not an unsubmitted query draft.
   * The browser URL records the page, while terms and chronology stay put.
   */
  function goToPage(offset) {
    if (!pageParams || !Number.isSafeInteger(offset) || offset < 0
        || offset === Number(pageParams.get("from"))) return;
    const p = new URLSearchParams(pageParams);
    p.set("from", String(offset));
    const locationParams = new URLSearchParams(location.search);
    if (offset) locationParams.set("from", String(offset));
    else locationParams.delete("from");
    history.pushState(null, "", location.pathname + paramsSuffix(locationParams) + location.hash);
    form.dispatchEvent(new CustomEvent("urlchange", {
      bubbles: true, detail: { url: new URL(location.href) }
    }));
    loadResults(p, true);
  }

  /**
   * Fetches one results.html page and streams it into #alix-results.
   * Pagination is enabled only after a complete, successful response.
   */
  async function loadResults(p = paramsFromControls(), scroll = false) {
    if (resultsCtrl) resultsCtrl.abort();
    const controller = resultsCtrl = new AbortController();
    const url = ALIX_BASE + "results.html" + paramsSuffix(p);

    pageParams = null;
    nextOffset = null;
    if (pager) pager.hidden = true;
    results.replaceChildren();
    results.setAttribute("aria-busy", "true");
    if (submit) submit.disabled = true;

    if (scroll) {
      results.focus({ preventScroll: true });
      results.scrollIntoView({ block: "start" });
    }
    try {
      const r = await fetch(url, {
        signal: controller.signal,
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      await streamHtmlInto(results, r, controller.signal);
      if (!controller.signal.aborted) renderPager(p);
    }
    catch (err) {
      if (!controller.signal.aborted && err.name !== "AbortError") {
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

    writeLocationFromControls(false, true);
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
    const locationParams = new URLSearchParams(location.search);
    p.delete("docs");
    p.set("rows", String(pageSize(locationParams)));
    const from = Number(locationParams.get("from"));
    p.set("from", String(Number.isSafeInteger(from) && from > 0 && from <= 2147483647 ? from : 0));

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
    const rows = pageSize(new URLSearchParams(location.search));
    if (rows !== ROWS) p.set("rows", String(rows));

    return p;
  }

  /**
   * Uses a fixed default page size and accepts explicit rows/legacy docs URLs.
   */
  function pageSize(p) {
    const rows = Number(p.get("rows") ?? p.get("docs"));
    return Number.isSafeInteger(rows) && rows > 0 ? Math.min(rows, MAX_ROWS) : ROWS;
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

      const value = control.name === "sort" && p.get("sort") === "docs"
        ? "score" : p.get(control.name);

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
    const {describe} = window.AlixSuggestions;
    if (infix !== null) {
      describe(termsCaption, infix, query ? "suggestions dans le contexte de " + query : "suggestions");
    }
    else if (query) {
      describe(termsCaption, query, "mots dans le contexte");
    }
    else {
      describe(termsCaption, "", "Mots spécifiques du corpus");
    }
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
          window.alixRangeProgress(control);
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
    termRequest.cancel();
    termsTbody.replaceChildren();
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
    window.alixRangeProgress(input);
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
      const html = await response.text();
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      appendHtml(target, html);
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
      window.alixRangeProgress(range);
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
   * Serialises current controls into the URL unless it is already current.
   *
   * @param {boolean} pushHistory
   * @param {boolean} [termsOnly=false] preserve the committed search and page
   * @returns {boolean} true when the URL was changed
   */
  function writeLocationFromControls(pushHistory, termsOnly = false) {
    const p = termsOnly ? new URLSearchParams(location.search) : locationParamsFromControls();
    if (termsOnly) {
      termListOptionControls().forEach(control => p.delete(control.name));
      appendTermListOptions(p, true);
    }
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