/* Reading interactions for the server-rendered Alix document. */
(() => {
  "use strict";

  const article = document.getElementById("reader-content");
  if (!article) return;
  const toc = document.getElementById("reader-toc");
  const header = document.getElementById("app-header");
  const y = element => element.getBoundingClientRect().top + window.scrollY;
  const readingLine = () => (header ? header.getBoundingClientRect().bottom : 0) + 12;
  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function fragmentTarget(hash) {
    if (!hash || hash === "#") return null;
    try {
      const element = document.getElementById(decodeURIComponent(hash.slice(1)));
      return element && article.contains(element) ? element : null;
    } catch { return null; }
  }

  // Full book TOC: identify the current chapter and retain native local anchors.
  let chapterLink = null;
  const sectionLinks = [];
  if (toc) {
    const targets = new Set();
    for (const link of toc.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href");
      const match = /^([^:/\\?#]+)(#.*)?$/.exec(href);
      let hash = href.startsWith("#") ? href : "";
      if (match) {
        let slug;
        try { slug = decodeURIComponent(match[1]); }
        catch { continue; }
        if (/[/\\]/.test(slug) || slug === "." || slug === "..") continue;
        if (slug === article.dataset.doc) {
          hash = match[2] || "#";
          link.setAttribute("href", hash);
          if (!match[2] && !chapterLink) chapterLink = link;
        } else {
          link.setAttribute("href", window.ALIX_DOCUMENT_URL(slug) + toc.dataset.query + (match[2] || ""));
          link.setAttribute("data-alix-nav", "");
        }
      }
      const target = fragmentTarget(hash);
      if (target && !targets.has(target)) {
        targets.add(target);
        sectionLinks.push({link, target, top: 0});
      }
    }
    // A contextual TOC may still mark the current page; do not rely on it.
    chapterLink = chapterLink || toc.querySelector('a[aria-current="page"]');
    if (chapterLink) chapterLink.classList.add("reader-chapter");
    for (const link of toc.querySelectorAll('a[aria-current="page"]')) {
      link.removeAttribute("aria-current");
    }
  }

  let activeLink = null;
  function setActive(link) {
    if (link === activeLink) return;
    if (activeLink) activeLink.removeAttribute("aria-current");
    activeLink = link;
    if (!link || !toc) return;
    link.setAttribute("aria-current", link === chapterLink ? "page" : "location");
    // Keep the active entry near the top of the TOC, not merely visible.
    // The browser clamps scrollTop at the beginning and end of the list.
    const box = toc.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    toc.scrollTop += item.top - box.top - toc.clientTop - toc.clientHeight * .15;
  }

  // A deliberately opened section remains selected at its clamped scroll position.
  let anchorTarget = fragmentTarget(location.hash);
  function syncToc() {
    if (!toc) return;
    const line = window.scrollY + readingLine();
    let link = chapterLink || sectionLinks[0]?.link || null;
    for (const entry of sectionLinks) {
      if (entry.top > line + 1) break;
      link = entry.link;
    }
    if (anchorTarget) {
      const entry = sectionLinks.find(item => item.target === anchorTarget);
      const destination = clamp(y(anchorTarget) - readingLine(), 0, maxScroll());
      if (Math.abs(window.scrollY - destination) < 4 && entry) link = entry.link;
      else anchorTarget = null;
    }
    setActive(link);
  }

  // Notes already contained in the document: enhance ordinary links, not replace them.
  function initNotes() {
    if (!("showPopover" in HTMLElement.prototype)) return;
    const popup = document.createElement("div");
    popup.className = "reader-note";
    popup.setAttribute("popover", "auto");
    popup.setAttribute("role", "region");
    popup.setAttribute("aria-label", "Note");
    popup.tabIndex = -1;
    const bar = document.createElement("div");
    bar.className = "reader-note-bar";
    const original = document.createElement("a");
    original.textContent = "Voir la note";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Fermer la note");
    bar.append(original, close);
    const content = document.createElement("div");
    popup.append(bar, content);
    document.body.append(popup);

    let source = null;
    const isOpen = () => popup.matches(":popover-open");
    function position() {
      if (!source || !isOpen()) return;
      const ref = source.getBoundingClientRect();
      const bounds = popup.getBoundingClientRect();
      const margin = 8;
      const minTop = readingLine();
      const maxTop = Math.max(minTop, window.innerHeight - bounds.height - margin);
      const below = ref.bottom + margin;
      const above = ref.top - bounds.height - margin;
      const top = below <= maxTop ? below : above;
      popup.style.left = clamp(ref.left, margin, Math.max(margin, window.innerWidth - bounds.width - margin)) + "px";
      popup.style.top = clamp(top, minTop, maxTop) + "px";
    }
    function dismiss(restoreFocus = false) {
      if (!isOpen()) return;
      popup.hidePopover();
      if (restoreFocus && source) source.focus({preventScroll: true});
    }
    close.addEventListener("click", () => dismiss(true));
    original.addEventListener("click", () => dismiss());
    popup.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss(true);
      }
    });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", () => dismiss(), {passive: true});

    article.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const ref = event.target.closest('a[role="doc-noteref"], a.noteref');
      if (!ref) return;
      const href = ref.getAttribute("href") || "";
      // A note on another page keeps its ordinary navigation.
      if (!href.startsWith("#")) return;
      const note = fragmentTarget(href);
      if (!note || !(note.matches('aside, [role="doc-footnote"], [role="doc-endnote"], .note') || note.closest('.footnotes'))) return;
      event.preventDefault();
      if (isOpen() && source === ref) {
        dismiss(true);
        return;
      }
      source = ref;
      const copy = note.cloneNode(true);
      copy.removeAttribute("id");
      for (const element of copy.querySelectorAll("[id]")) element.removeAttribute("id");
      for (const backlink of copy.querySelectorAll('[role="doc-backlink"], .noteback')) backlink.remove();
      content.replaceChildren(...copy.childNodes);
      original.href = href;
      if (!isOpen()) popup.showPopover();
      position();
      popup.focus({preventScroll: true});
    });
  }
  initNotes();

  // Paint complete search passages without wrapping or splitting the source HTML.
  if (typeof Highlight === "function" && window.CSS?.highlights) {
    const spans = new Highlight();
    const ends = new Map(Array.from(article.querySelectorAll("wbr.hl-end[data-hl]"),
      end => [end.dataset.hl, end]));
    for (const start of article.querySelectorAll("wbr.hl-start[data-hl]")) {
      const end = ends.get(start.dataset.hl);
      if (!end) continue;
      const range = document.createRange();
      range.setStartAfter(start);
      range.setEndBefore(end);
      if (!range.collapsed) spans.add(range);
    }
    window.CSS.highlights.set("span-hl", spans);
  }

  // Search navigation uses the existing passage and isolated-term markup.
  const hits = Array.from(article.querySelectorAll(".hl-anchor"));
  const orphans = Array.from(article.querySelectorAll("mark.term.orphan"));
  let hitPositions = [];
  let markers = [];
  let selectedHit = -1;
  let selectedScroll = null;

  function currentHit() {
    if (selectedScroll !== null && Math.abs(window.scrollY - selectedScroll) < 3) return selectedHit;
    selectedScroll = null;
    const line = window.scrollY + readingLine();
    let i = 0;
    while (i < hitPositions.length && hitPositions[i] <= line + 2) i++;
    return i - 1;
  }

  function goToHit(index) {
    if (index < 0 || index >= hitPositions.length) return;
    selectedHit = index;
    selectedScroll = clamp(hitPositions[index] - readingLine(), 0, maxScroll());
    window.scrollTo(0, selectedScroll);
    schedule();
  }

  // Passage controls belong to the search field, not the overview rail.
  const query = header?.querySelector(".app-query");
  let navigation = null;
  if (query && hits.length) {
    const controls = document.createElement("div");
    controls.className = "reader-hit-nav";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Passages trouvés");
    const previous = document.createElement("button");
    const next = document.createElement("button");
    previous.type = next.type = "button";
    previous.innerHTML = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    next.innerHTML = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12l7 7 7-7"/></svg>';
    previous.title = "Passage précédent";
    next.title = "Passage suivant";
    previous.setAttribute("aria-label", previous.title);
    next.setAttribute("aria-label", next.title);
    const count = document.createElement("span");
    count.className = "reader-hit-count";
    count.setAttribute("aria-label", "Passage courant");
    controls.append(previous, count, next);
    query.append(controls);
    previous.addEventListener("click", () => goToHit(currentHit() - 1));
    next.addEventListener("click", () => goToHit(currentHit() + 1));
    navigation = {previous, next, count};
  }

  // One sticky search rail at the article boundary. Native scrolling stays intact.
  let rail = null;
  if (hits.length || orphans.length) {
    rail = document.createElement("div");
    rail.className = "reader-hit-rail";
    rail.tabIndex = 0;
    rail.setAttribute("role", "group");
    rail.setAttribute("aria-label", "Répartition des occurrences. Utilisez les flèches pour naviguer.");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    rail.append(canvas);
    article.after(rail);
    article.parentElement.classList.add("reader-has-hits");

    function jump(marker) {
      if (!marker) return;
      if (marker.index >= 0) goToHit(marker.index);
      else {
        selectedScroll = null;
        window.scrollTo(0, clamp(marker.top - readingLine(), 0, maxScroll()));
        schedule();
      }
    }

    // Select the nearest marker; give matching passages priority at equal distance.
    rail.addEventListener("click", event => {
      const rect = rail.getBoundingClientRect();
      if (!rect.height) return;
      const top = y(article) + (event.clientY - rect.top) / rect.height * article.getBoundingClientRect().height;
      const nearest = markers.reduce((best, marker) => {
        if (!best) return marker;
        const delta = Math.abs(marker.top - top), distance = Math.abs(best.top - top);
        return delta < distance || (delta === distance && best.index < 0 && marker.index >= 0) ? marker : best;
      }, null);
      jump(nearest);
    });
    rail.addEventListener("keydown", event => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const line = window.scrollY + readingLine();
      if (event.key === "ArrowDown") jump(markers.find(marker => marker.top > line + 2));
      else {
        for (let i = markers.length - 1; i >= 0; i--) {
          if (markers[i].top < line - 2) {
            jump(markers[i]);
            break;
          }
        }
      }
    });
  }

  function paintOverview() {
    if (!rail) return;
    const canvas = rail.firstElementChild;
    const width = rail.clientWidth;
    const height = rail.clientHeight;
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    const origin = y(article);
    const total = article.getBoundingClientRect().height || 1;
    // Draw isolated terms first so matching passages remain visible at overlaps.
    for (const [matched, color, size] of [[false, getComputedStyle(rail).color, 2], [true, getComputedStyle(canvas).color, 3]]) {
      ctx.fillStyle = color;
      for (const marker of markers) {
        if ((marker.index >= 0) !== matched) continue;
        ctx.fillRect(0, clamp((marker.top - origin) / total * height, 0, Math.max(0, height - size)), width, size);
      }
    }
  }

  function syncNavigation() {
    if (!navigation) return;
    const {count, previous, next} = navigation;
    const index = currentHit();
    count.textContent = (index + 1) + "/" + hits.length;
    previous.disabled = index <= 0;
    next.disabled = index >= hitPositions.length - 1;
  }

  // Geometry changes less often than the scroll position. Batch both updates.
  let pending = false;
  let measure = true;
  function update() {
    pending = false;
    if (measure) {
      measure = false;
      for (const entry of sectionLinks) entry.top = y(entry.target);
      sectionLinks.sort((a, b) => a.top - b.top);
      hitPositions = hits.map(y).sort((a, b) => a - b);
      markers = hitPositions.map((top, index) => ({top, index}))
        .concat(orphans.map(element => ({top: y(element), index: -1})))
        .sort((a, b) => a.top - b.top);
      if (rail) rail.style.maxHeight = article.getBoundingClientRect().height + "px";
      paintOverview();
    }
    syncToc();
    syncNavigation();
  }
  function schedule(remeasure = false) {
    measure = measure || remeasure;
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  function onHash() {
    anchorTarget = fragmentTarget(location.hash);
    selectedScroll = null;
    schedule(true);
  }
  window.addEventListener("scroll", () => schedule(), {passive: true});
  window.addEventListener("resize", () => schedule(true));
  window.addEventListener("hashchange", onHash);
  window.addEventListener("pageshow", onHash);
  window.addEventListener("load", () => schedule(true));
  article.addEventListener("load", () => schedule(true), true);
  article.addEventListener("toggle", () => schedule(true), true);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => schedule(true));
    observer.observe(article);
    if (header) observer.observe(header);
    if (rail) observer.observe(rail);
  }
  if (rail) {
    new MutationObserver(() => schedule(true)).observe(document.documentElement, {attributes: true, attributeFilter: ["class"]});
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => schedule(true));
  }
  if (document.fonts) document.fonts.ready.then(() => schedule(true));
  schedule(true);
})();
