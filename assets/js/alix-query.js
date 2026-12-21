(() => {
  "use strict";
  function isWordBoundary(c) {
    return /[\s,;()"]/.test(c);
  }

  function normalizeQuery(s) {
    return s.replace(/[ \t,;]+/g, " ").trim();
  }

  function queryUnitAt(value, pos) {
    let openQuote = -1;
    let lastQuote = -1;

    for (let i = 0; i < pos; i++) {
      if (value[i] !== '"') continue;
      if (openQuote < 0) openQuote = i;
      else { lastQuote = openQuote; openQuote = -1; }
    }

    if (openQuote < 0 && lastQuote >= 0 && value[pos - 1] === '"') {
      return {contentStart: lastQuote + 1, contentEnd: pos - 1,
        replaceStart: lastQuote, replaceEnd: pos, quoted: true};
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

  function cursorContext(q) {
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
      infix: context.quoted ? currentTerm.replace(/[ \t]+/g, "_") : currentTerm,
      qWithoutCurrentTerm,
      quoted: context.quoted,
    };
  }

  // Chronology/Map interpret each top-level lexical unit as a focus.
  function focusSpans(value) {
    const spans = [];
    let start = -1, depth = 0, quoted = false;
    for (let i = 0; i <= value.length; i++) {
      const c = value[i];
      if (i === value.length || (!quoted && depth === 0 && /[\s,;]/.test(c))) {
        if (start >= 0) spans.push({start, end: i, value: value.slice(start, i)});
        start = -1;
        continue;
      }
      if (start < 0) start = i;
      if (c === '"') quoted = !quoted;
      else if (!quoted && c === '(') depth++;
      else if (!quoted && c === ')') depth = Math.max(0, depth - 1);
    }
    return spans;
  }

  // The URL is the committed query. A caret move within it is inspection,
  // not a request for spelling suggestions.
  function caretIntent(q) {
    if (q.selectionStart !== q.selectionEnd) return null;
    const committed = new URLSearchParams(location.search).get("q") || "";
    const unchanged = normalizeQuery(q.value) === normalizeQuery(committed);
    const context = cursorContext(q);
    const pos = q.selectionStart ?? q.value.length;
    const spans = focusSpans(q.value);
    const focusIndex = spans.findIndex(span => pos >= span.start && pos <= span.end);
    return {
      ...context,
      unchanged,
      completion: !unchanged && !!context.currentTerm,
      focusIndex,
      focus: spans[focusIndex],
    };
  }

  function watchCaret(q, onIntent) {
    const update = () => {
      const intent = caretIntent(q);
      if (intent) onIntent(intent);
    };
    for (const event of ["input", "focus", "click"]) {
      q.addEventListener(event, update);
    }
    q.addEventListener("keyup", event => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) update();
    });
  }

  function literal(form) {
    return /\s/.test(form) ? '"' + form + '"' : form;
  }

  // Space means co-occurrence in the document viewer, parentheses mean union.
  function focus(forms) {
    const terms = [...new Set(forms)].filter(Boolean).map(literal);
    return terms.length > 1 ? '(' + terms.join(' ') + ')' : terms[0] || '';
  }

  function insertTerm(q, word, append = false) {
    const value = q.value;
    const pos = q.selectionStart ?? value.length;
    const context = append ? {replaceStart: value.length, replaceEnd: value.length, quoted: false} : queryUnitAt(value, pos);
    const normalizedWord = word.replaceAll("_", " ");
    const term = context.quoted || normalizedWord.includes(" ")
      ? '"' + normalizedWord + '"'
      : normalizedWord;
    const suffix = value.slice(context.replaceEnd);
    const separator = suffix === "" || !isWordBoundary(suffix[0])
      ? " "
      : "";

    const prefix = value.slice(0, context.replaceStart);
    const gap = append && prefix && !/[\s,;(]/.test(prefix.at(-1)) ? " " : "";
    q.value = prefix + gap
      + term
      + separator
      + suffix;

    const newPos = context.replaceStart + gap.length
      + term.length
      + separator.length;

    q.setSelectionRange(newPos, newPos);
    q.focus();

  }
  window.AlixQuery = {normalizeQuery, queryUnitAt, isWordBoundary, cursorContext, focusSpans, caretIntent, watchCaret, focus, insertTerm};
})();
