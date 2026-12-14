/**
 * alix-snipcite.js — highlight-to-cite for search snippets and full texts.
 *
 * A citable document is any ancestor carrying `data-slug`. Optional
 * `data-byline` and `data-year` provide the short citation. Its APA-style
 * reference is read from `.bibl.source`.
 *
 * In search results, a selection must remain inside one `.snippet`, because
 * separate snippets are not contiguous in the source document. In full text,
 * a selection may span normal block elements inside the same citable document.
 */
(function () {
  "use strict";

  /** Button labels. Set to an empty string (or another falsy value) to disable. */
  const citation = "citation";
  const reference = "référence";

  /** Enable concise console diagnostics. */
  const DEBUG = false;

  /** A "content" word carries more than this many letters. */
  const WORD_MIN = 4;

  /** Minimum content words the start component must contain. */
  const START_CONTENT = 3;

  /** Hard cap on start length, in words, when content is sparse. */
  const START_MAX = 9;

  /** Words taken from the trailing edge for the range end. */
  const END = 3;

  let box = null;
  let current = null;
  let listening = false;
  let buttonDown = false;
  const buttons = {};

  /**
   * Log diagnostics when DEBUG is enabled.
   * @param {...any} args
   */
  function debug(...args) {
    if (DEBUG) console.debug("[citator]", ...args);
  }

  /**
   * Escape a string for inclusion in HTML text or an attribute value.
   * @param {string} value
   * @returns {string}
   */
  function esc(value) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Build an HTML anchor.
   * @param {string} href
   * @param {string} label
   * @returns {string}
   */
  function anchor(href, label) {
    return '<a href="' + esc(href) + '">' + esc(label) + "</a>";
  }

  /**
   * Build the canonical document URL.
   * @param {string} slug
   * @returns {string}
   */
  function documentUrl(slug) {
    if (typeof window.ALIX_CITATION_BASE === "string" && window.ALIX_CITATION_BASE) {
      return new URL(slug, new URL(window.ALIX_CITATION_BASE, document.baseURI)).href;
    }
    if (typeof window.ALIX_DOCUMENT_URL === "function") {
      return new URL(window.ALIX_DOCUMENT_URL(slug), document.baseURI).href;
    }
    return new URL(slug, document.baseURI).href;
  }

  /**
   * Build the canonical URL for the current selected passage.
   * @returns {string}
   */
  function canonicalUrl() {
    return documentUrl(current.slug) + "#:~:" + fragment(current.text, current.prefix);
  }

  /**
   * Copy HTML + plain-text flavours to the clipboard, degrading if the async API
   * is unavailable. Must run from a user gesture (the button click satisfies this).
   * @param {string} html
   * @param {string} plain
   * @returns {Promise<void>}
   */
  async function copy(html, plain) {
    if (navigator.clipboard && window.ClipboardItem) {
      debug("clipboard: ClipboardItem");
      const item = new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([plain], { type: "text/plain" }),
      });
      await navigator.clipboard.write([item]);
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      debug("clipboard: writeText");
      await navigator.clipboard.writeText(plain);
    } else {
      debug("clipboard: execCommand fallback");
      const ta = document.createElement("textarea");
      ta.value = plain;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }

  /**
   * Copy the selected content followed, when possible, by a short citation linked
   * to the canonical URL of the selected passage.
   * @returns {Promise<void>}
   */
  async function copyCitation() {
    const cited = current.byline && current.year;
    const label = cited ? current.byline + ", " + current.year : "";
    const htmlCitation = cited ? " (" + anchor(canonicalUrl(), label) + ")" : "";
    const plainCitation = cited ? " (" + label + ")" : "";
    await copy(current.html + htmlCitation, current.text + plainCitation);
  }

  /**
   * Copy the APA-style reference followed by a canonical link to the selection.
   * @returns {Promise<void>}
   */
  async function copyReference() {
    const passageUrl = canonicalUrl();
    const docUrl = documentUrl(current.slug);
    const html = current.sourceHtml + " " + anchor(passageUrl, docUrl);
    const plain = current.sourceText + " " + docUrl;
    await copy(html, plain);
  }

  /**
   * Handle an action button click.
   * @param {HTMLButtonElement} button
   * @param {Function} action
   * @returns {Promise<void>}
   */
  async function onClick(button, action) {
    debug("click", button.textContent, current);
    if (!current) {
      debug("click ignored: no current selection");
      buttonDown = false;
      return;
    }
    try {
      await action();
      button.textContent = "copié !";
      debug("copy succeeded");
      setTimeout(hide, 700);
    } catch (e) {
      console.error("[citator] copy failed", e);
      button.textContent = "échec";
      setTimeout(hide, 1200);
    } finally {
      buttonDown = false;
    }
  }

  /**
   * Percent-encode one directive component, also encoding hyphens (which are
   * syntactically significant as prefix/suffix delimiters).
   * @param {string} s
   * @returns {string}
   */
  function encPart(s) {
    return encodeURIComponent(s).replace(/-/g, "%2D");
  }

  /**
   * Build the `text=...` fragment directive for a normalized selection. A
   * selection short enough to be covered by start+end is emitted as a single
   * exact match; otherwise a discriminant `start,end` range is used. A non-empty
   * prefix is prepended as `prefix-,` to disambiguate a recurrent head.
   * @param {string} text normalized, single-spaced selection
   * @param {string} prefix disambiguating context before the selection, or ""
   * @returns {string}
   */
  function fragment(text, prefix) {
    const words = text.split(" ");
    const head = prefix ? encPart(prefix) + "-," : "";
    const s = startLen(words);
    if (words.length <= s + END) {
      return "text=" + head + encPart(words.join(" "));
    }
    const start = encPart(words.slice(0, s).join(" "));
    const end = encPart(words.slice(-END).join(" "));
    return "text=" + head + start + "," + end;
  }

  /**
   * Count the letters in a word, ignoring digits and punctuation.
   * @param {string} word
   * @returns {number}
   */
  function letters(word) {
    return (word.match(/\p{L}/gu) || []).length;
  }

  /**
   * Length, in words, of the start component: grown until it holds START_CONTENT
   * words of more than WORD_MIN letters. Capped at START_MAX.
   * @param {string[]} words
   * @returns {number}
   */
  function startLen(words) {
    let content = 0;
    for (let i = 0; i < words.length; i++) {
      if (i >= START_MAX) return i;
      if (letters(words[i]) > WORD_MIN) content++;
      if (content >= START_CONTENT) return i + 1;
    }
    return words.length;
  }

  /**
   * Hide the buttons and clear pending state.
   */
  function hide() {
    if (box) box.style.display = "none";
    current = null;
  }

  /**
   * Resolve the element for a selection boundary node.
   * @param {Node} node
   * @returns {Element|null}
   */
  function nodeEl(node) {
    if (!node) return null;
    return node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  }

  /**
   * Collapse French/HTML whitespace, drop the 🔗 anchor glyph, and trim.
   * @param {string} s
   * @returns {string}
   */
  function normalize(s) {
    return s
      .replace(/\uD83D\uDD17/g, " ")
      .replace(/[\u00A0\u202F\u2009]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Serialize the selected range as HTML, preserving inline markup.
   * @param {Range} range
   * @returns {string}
   */
  function rangeHtml(range) {
    const div = document.createElement("div");
    div.appendChild(range.cloneContents());
    return div.innerHTML.trim();
  }

  /**
   * Return the common citable document containing both selection boundaries.
   * Search-result selections must additionally remain inside one `.snippet`.
   * @param {Element|null} start
   * @param {Element|null} end
   * @returns {Element|null}
   */
  function selectionRoot(start, end) {
    if (!start || !end) return null;

    const startRoot = start.closest("[data-slug]");
    const endRoot = end.closest("[data-slug]");
    if (!startRoot || startRoot !== endRoot || !startRoot.dataset.slug) return null;

    const startSnippet = start.closest(".snippet");
    const endSnippet = end.closest(".snippet");
    if ((startSnippet || endSnippet) && startSnippet !== endSnippet) return null;

    return startRoot;
  }

  /**
   * Re-evaluate the current selection and position the buttons, or hide them.
   */
  function place() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return hide();

    const text = normalize(sel.toString());
    if (!text) return hide();

    const anchorEl = nodeEl(sel.anchorNode);
    const focusEl = nodeEl(sel.focusNode);
    const root = selectionRoot(anchorEl, focusEl);
    if (!root) return hide();

    const range = sel.getRangeAt(0);
    const prefixEl = anchorEl.closest("[data-prefix]");
    const source = root.querySelector(".bibl.source");

    current = {
      byline: root.dataset.byline || "",
      html: rangeHtml(range),
      prefix: prefixEl && root.contains(prefixEl) ? normalize(prefixEl.dataset.prefix || "") : "",
      slug: root.dataset.slug,
      sourceHtml: source ? source.innerHTML.trim() : "",
      sourceText: source ? normalize(source.textContent || "") : "",
      text: text,
      year: root.dataset.year || "",
    };

    debug("selection accepted", current);

    if (buttons.citation) {
      buttons.citation.textContent = citation;
      buttons.citation.style.display = "";
    }
    if (buttons.reference) {
      buttons.reference.textContent = reference;
      buttons.reference.style.display = current.sourceHtml ? "" : "none";
    }
    if (!buttons.citation && (!buttons.reference || !current.sourceHtml)) return hide();

    box.style.display = "flex";
    const rect = range.getBoundingClientRect();
    const top = rect.top + window.scrollY - box.offsetHeight - 8;
    const left = rect.left + window.scrollX + rect.width / 2 - box.offsetWidth / 2;
    box.style.top = Math.max(top, window.scrollY + 2) + "px";
    box.style.left = Math.max(left, 2) + "px";
  }

  /**
   * Create one configured action button.
   * @param {string} label
   * @param {Function} action
   * @returns {HTMLButtonElement|null}
   */
  function makeButton(label, action) {
    if (!label) return null;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "snipcite-btn";
    button.textContent = label;
    button.addEventListener("mousedown", (e) => {
      e.preventDefault();
      buttonDown = true;
      debug("button mousedown", label);
    });
    button.addEventListener("click", (e) => {
      e.preventDefault();
      debug("button click", label);
      onClick(button, action);
    });
    box.appendChild(button);
    return button;
  }

  const Snipcite = {
    /**
     * Detach listeners and hide the buttons.
     */
    disable() {
      if (!listening) return;
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("selectionchange", onSelectionChange);
      window.removeEventListener("scroll", hide, true);
      listening = false;
      hide();
    },

    /**
     * Attach listeners so selections raise the buttons.
     */
    enable() {
      if (listening || !box) return;
      document.addEventListener("mouseup", onMouseUp);
      document.addEventListener("mousedown", onMouseDown);
      document.addEventListener("selectionchange", onSelectionChange);
      window.addEventListener("scroll", hide, true);
      listening = true;
    },

    /**
     * Create the configured buttons once and start listening.
     */
    init() {
      if (box || (!citation && !reference)) return;

      box = document.createElement("div");
      box.className = "snipcite-actions";
      box.style.cssText =
        "position:absolute;display:none;gap:.35em;z-index:9999;white-space:nowrap;";

      buttons.citation = makeButton(citation, copyCitation);
      buttons.reference = makeButton(reference, copyReference);

      document.body.appendChild(box);
      this.enable();
    },
  };

  function onMouseDown(e) {
    if (box && !box.contains(e.target)) hide();
  }

  function onMouseUp(e) {
    if (box && box.contains(e.target)) {
      debug("button mouseup: keep current selection");
      return;
    }
    setTimeout(place, 0);
  }

  function onSelectionChange() {
    if (buttonDown) {
      debug("selectionchange ignored during button press");
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) hide();
  }

  window.Snipcite = Snipcite;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => Snipcite.init());
  } else {
    Snipcite.init();
  }
})();
