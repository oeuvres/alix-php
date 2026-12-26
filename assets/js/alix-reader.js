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
    // Scroll only the TOC, never the document.
    const box = toc.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < box.top) toc.scrollTop += item.top - box.top - 8;
    else if (item.bottom > box.bottom) toc.scrollTop += item.bottom - box.bottom + 8;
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

  // One overview track, with one marker per passage or isolated term.
  const hits = Array.from(article.querySelectorAll(".hl-anchor"));
  const orphans = Array.from(article.querySelectorAll("mark.term.orphan"));
  let overview = null;
  let hitPositions = [];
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

  function initOverview() {
    if (!hits.length && !orphans.length) return null;
    const panel = document.createElement("aside");
    panel.className = "reader-hits";
    panel.setAttribute("aria-label", "Occurrences de recherche");
    const previous = document.createElement("button");
    const next = document.createElement("button");
    previous.type = next.type = "button";
    previous.textContent = "↑";
    next.textContent = "↓";
    previous.title = "Passage précédent";
    next.title = "Passage suivant";
    previous.setAttribute("aria-label", previous.title);
    next.setAttribute("aria-label", next.title);
    const count = document.createElement("span");
    count.className = "reader-hit-count";
    count.setAttribute("aria-label", "Passage courant");
    const track = document.createElement("div");
    track.className = "reader-hit-track";
    track.tabIndex = 0;
    track.setAttribute("role", "scrollbar");
    track.setAttribute("aria-label", "Répartition des occurrences");
    track.setAttribute("aria-controls", article.id);
    track.setAttribute("aria-orientation", "vertical");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const viewport = document.createElement("div");
    viewport.className = "reader-hit-viewport";
    track.append(canvas, viewport);
    panel.append(previous, count, next, track);
    if (!hits.length) previous.hidden = count.hidden = next.hidden = true;
    document.body.append(panel);
    article.parentElement.classList.add("reader-has-hits");

    function step(direction) {
      const index = currentHit() + direction;
      if (index < 0 || index >= hitPositions.length) return;
      selectedHit = index;
      selectedScroll = clamp(hitPositions[index] - readingLine(), 0, maxScroll());
      window.scrollTo(0, selectedScroll);
      schedule();
    }
    previous.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    function scrollAt(event) {
      const rect = track.getBoundingClientRect();
      if (!rect.height) return;
      selectedScroll = null;
      const ratio = clamp((event.clientY - rect.top) / rect.height, 0, 1);
      const height = document.documentElement.scrollHeight;
      window.scrollTo(0, clamp(ratio * height - window.innerHeight / 2, 0, maxScroll()));
      schedule();
    }
    track.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      track.setPointerCapture(event.pointerId);
      scrollAt(event);
    });
    track.addEventListener("pointermove", event => {
      if (track.hasPointerCapture(event.pointerId)) scrollAt(event);
    });
    track.addEventListener("keydown", event => {
      const actions = {
        ArrowUp: -40, ArrowDown: 40,
        PageUp: -window.innerHeight, PageDown: window.innerHeight,
        Home: -maxScroll(), End: maxScroll()
      };
      if (!Object.prototype.hasOwnProperty.call(actions, event.key)) return;
      event.preventDefault();
      selectedScroll = null;
      window.scrollBy(0, actions[event.key]);
      schedule();
    });
    return {panel, previous, next, count, track, canvas, viewport};
  }

  overview = initOverview();

  function paintOverview() {
    if (!overview) return;
    const {canvas, track} = overview;
    const width = track.clientWidth;
    const height = track.clientHeight;
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale);
    const total = document.documentElement.scrollHeight || 1;
    // Draw isolated terms first so matches remain visible at overlapping positions.
    ctx.fillStyle = getComputedStyle(track).color;
    for (const element of orphans) {
      const top = clamp(y(element) / total * height, 0, Math.max(0, height - 2));
      ctx.fillRect(0, top, width, 2);
    }
    ctx.fillStyle = getComputedStyle(canvas).color;
    for (const top of hitPositions) {
      ctx.fillRect(0, clamp(top / total * height, 0, Math.max(0, height - 3)), width, 3);
    }
  }

  function syncOverview() {
    if (!overview) return;
    const {track, viewport, count, previous, next} = overview;
    const total = document.documentElement.scrollHeight || 1;
    const scroll = window.scrollY;
    const index = currentHit();
    count.textContent = (index + 1) + "/" + hits.length;
    previous.disabled = index <= 0;
    next.disabled = index >= hitPositions.length - 1;
    const top = clamp(scroll / total, 0, 1);
    const height = clamp(window.innerHeight / total, 0, 1 - top);
    viewport.style.top = (top * 100) + "%";
    viewport.style.height = (height * 100) + "%";
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(Math.round(maxScroll() ? scroll / maxScroll() * 100 : 0)));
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
      paintOverview();
    }
    syncToc();
    syncOverview();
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
    if (overview) observer.observe(overview.track);
  }
  if (overview) {
    new MutationObserver(() => schedule(true)).observe(document.documentElement, {attributes: true, attributeFilter: ["class"]});
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => schedule(true));
  }
  if (document.fonts) document.fonts.ready.then(() => schedule(true));
  schedule(true);
})();
