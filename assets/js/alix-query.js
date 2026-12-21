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
      qWithoutCurrentTerm,
      quoted: context.quoted,
    };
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
  window.AlixQuery = {normalizeQuery, queryUnitAt, isWordBoundary, cursorContext, insertTerm};
})();
