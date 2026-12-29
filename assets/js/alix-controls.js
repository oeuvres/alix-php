"use strict";

/**
 * Shared controls, contextual hints and form ↔ URL behaviors.
 *
 * <p>Contract: a control's {@code name} is its URL parameter.</p>
 *
 * <pre>
 *   <form data-url>
 *       On load, controls are filled from matching URL parameters. On submit,
 *       named non-empty values are written to the URL with replaceState(), then
 *       a bubbling "urlchange" CustomEvent is dispatched on the form.
 *
 *   <form data-autosubmit>
 *       A "change" on an associated control submits the form.
 *
 *   <input data-autosubmit="input">
 *       "input" events submit the associated form after a short trailing
 *       debounce. A following "change" cancels the pending timer and submits
 *       immediately. This is intended for sliders and similar live controls.
 *
 *   <input type="range" data-for="number-id">
 *       A proxy for the referenced number input, which owns the value and URL
 *       name. With an optional list="preset-list", slider positions instead
 *       select the numeric values in the datalist at equidistant intervals.
 *
 *   <output for="id">
 *       Mirrors the value of the referenced control, live on "input".
 * </pre>
 *
 * <p>Listeners are delegated at document level and resolved through
 * {@code event.target.form}, so controls associated with {@code form="id"}
 * may live outside the form element.</p>
 */
(() => {
  const LIVE_SUBMIT_DELAY = 140;
  const submitTimers = new WeakMap();

  function autosubmit(event) {
    const control = event.target;
    // A proxy already dispatches a change on its number input.
    if (control?.matches?.('input[type="range"][data-for]')) return;
    const form = control && control.form;
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-autosubmit")) {
      return;
    }

    cancelLiveSubmit(form);
    form.requestSubmit();
  }

  /**
   * Synchronizes the CSS fill used by Chromium and WebKit range tracks.
   * Firefox calculates its native progress independently.
   * Call after programmatic changes to the range's value.
   *
   * @param {HTMLInputElement} range
   */
  function updateRangeProgress(range) {
    const min = Number(range.min || 0);
    const max = Number(range.max || 100);
    const progress = max > min ? 100 * (range.valueAsNumber - min) / (max - min) : 0;
    range.style.setProperty("--range-progress", `${Math.max(0, Math.min(100, progress))}%`);
  }

  function bindRanges(root = document) {
    const valuesByList = new WeakMap();

    for (const range of root.querySelectorAll('input[type="range"][data-for]')) {
      const target = document.getElementById(range.dataset.for);
      if (!(target instanceof HTMLInputElement) || target.type !== "number") continue;

      const list = document.getElementById(range.getAttribute("list") || "");
      let values = null;
      if (list instanceof HTMLDataListElement) {
        values = valuesByList.get(list);
        if (!values) {
          values = [...list.options]
            .map(option => Number(option.value))
            .filter(Number.isFinite);
          valuesByList.set(list, values);
          if (values.length) {
            /* The visible range uses indices; datalist labels show real values. */
            list.replaceChildren(...values.map((value, index) => {
              const option = document.createElement("option");
              option.value = String(index);
              option.label = String(value);
              return option;
            }));
          }
        }
        if (!values.length) values = null;
      }

      if (values) {
        range.min = "0";
        range.max = String(values.length - 1);
        range.step = "1";
      }
      else {
        for (const attr of ["min", "max", "step"]) {
          if (!range.hasAttribute(attr) && target.hasAttribute(attr)) {
            range.setAttribute(attr, target.getAttribute(attr));
          }
        }
      }

      const syncRange = () => {
        if (!Number.isFinite(target.valueAsNumber)) return;
        range.value = values ? String(values.reduce(
          (best, candidate, index) =>
            Math.abs(candidate - target.valueAsNumber) < Math.abs(values[best] - target.valueAsNumber)
              ? index : best, 0
        )) : target.value;
        if (values) range.setAttribute("aria-valuetext", String(values[range.valueAsNumber]));
        updateRangeProgress(range);
      };

      syncRange();
      target.addEventListener("input", syncRange);
      target.addEventListener("change", syncRange);

      range.addEventListener("input", () => {
        const value = values ? values[range.valueAsNumber] : range.valueAsNumber;
        if (!Number.isFinite(value)) return;
        target.value = String(value);
        target.dispatchEvent(new Event("input", { bubbles: true }));
      });

      range.addEventListener("change", () => {
        target.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
  }

  function cancelLiveSubmit(form) {
    const timer = submitTimers.get(form);
    if (timer !== undefined) {
      clearTimeout(timer);
      submitTimers.delete(form);
    }
  }

  function fillControl(control, params) {
    const name = control.name;
    if (!name || !params.has(name)) {
      return;
    }
    if (
      control.type === "button" ||
      control.type === "submit" ||
      control.type === "reset" ||
      control.type === "file" ||
      control.type === "password"
    ) {
      return;
    }

    const values = params.getAll(name);
    if (control.type === "checkbox" || control.type === "radio") {
      control.checked = values.includes(control.value);
    }
    else if (control instanceof HTMLSelectElement) {
      for (const option of control.options) {
        option.selected = values.includes(option.value);
      }
    }
    else {
      control.value = values[values.length - 1];
    }
  }

  function fillForms(params) {
    for (const form of document.querySelectorAll("form[data-url]")) {
      for (const control of form.elements) {
        fillControl(control, params);
      }
    }
  }

  function init() {
    /* Fill real controls first; preset range proxies then reflect URL values. */
    fillForms(new URLSearchParams(window.location.search));
    bindRanges();
    document.querySelectorAll('input[type="range"]').forEach(updateRangeProgress);
    syncOutputs();
    initHints();
    initNavigation();

    document.addEventListener("input", onInput);
    document.addEventListener("change", autosubmit);
    document.addEventListener("reset", onReset);
    document.addEventListener("submit", onSubmit);
  }

  /**
   * Native popovers: hover/focus opens a transient hint, while the button
   * retains its native click/tap action. Leave time to cross the small gap
   * between the button and the hint. Escape and light dismissal are native.
   */
  function initHints() {
    for (const button of document.querySelectorAll("button.control-hint-button[popovertarget]")) {
      const panel = document.getElementById(button.getAttribute("popovertarget"));
      if (!panel || typeof panel.showPopover !== "function") continue;

      const isOpen = () => panel.matches(":popover-open");
      let timer;
      let transient = false;
      const syncValues = () => {
        for (const slot of panel.querySelectorAll("[data-value]")) {
          const control = document.getElementById(slot.dataset.value);
          if (control && "value" in control) slot.textContent = control.value;
        }
      };
      const open = delay => {
        clearTimeout(timer);
        if (!isOpen()) timer = setTimeout(() => {
          transient = true;
          // Use the declarative invoker, including its implicit CSS anchor.
          button.click();
        }, delay);
      };
      const close = () => {
        clearTimeout(timer);
        if (!transient || !isOpen()) return;
        timer = setTimeout(() => {
          if (!button.matches(":hover, :focus-visible") &&
              !panel.matches(":hover, :focus-within") && isOpen()) panel.hidePopover();
        }, 250);
      };

      button.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") open(180);
      });
      button.addEventListener("pointerleave", close);
      // Cancel a pending hover opening before a real click/tap.
      button.addEventListener("pointerdown", () => clearTimeout(timer));
      button.addEventListener("focusin", () => {
        if (button.matches(":focus-visible")) open(0);
      });
      button.addEventListener("focusout", close);
      panel.addEventListener("pointerenter", () => clearTimeout(timer));
      panel.addEventListener("pointerleave", close);
      panel.addEventListener("focusin", () => clearTimeout(timer));
      panel.addEventListener("focusout", close);
      panel.addEventListener("beforetoggle", event => {
        clearTimeout(timer);
        if (event.newState === "open") syncValues();
        else transient = false;
      });
      for (const event of ["input", "change", "urlchange"]) {
        document.addEventListener(event, () => { if (isOpen()) syncValues(); });
      }

      // Popover arrived before CSS anchor positioning. Retain adjacent
      // placement in browsers supporting the former but not the latter.
      if (!CSS.supports("position-area: bottom span-all")) {
        const position = () => {
          if (!isOpen()) return;
          const rect = button.getBoundingClientRect();
          const gap = 4;
          const below = innerHeight - rect.bottom - 2 * gap;
          const above = rect.top - 2 * gap;
          const useAbove = below < panel.scrollHeight && above > below;
          panel.style.maxHeight = Math.max(0, useAbove ? above : below) + "px";
          panel.style.left = Math.max(gap, Math.min(rect.left, innerWidth - panel.offsetWidth - gap)) + "px";
          panel.style.top = (useAbove ? rect.top - panel.offsetHeight - gap : rect.bottom + gap) + "px";
          panel.style.right = panel.style.bottom = "auto";
          panel.style.margin = "0";
        };
        panel.addEventListener("toggle", position);
        window.addEventListener("resize", position);
        window.addEventListener("scroll", position, true);
      }
    }
  }

  /** Transfer only the parameters declared by the application header. */
  function navigationParams(useControls = true) {
    const header = document.querySelector("#app-header[data-shared-params]");
    const params = new URLSearchParams();
    if (!header) return params;
    const current = new URLSearchParams(location.search);
    const form = document.getElementById("alix-form");
    for (const name of header.dataset.sharedParams.split(/\s+/)) {
      const control = useControls && form ? form.elements.namedItem(name) : null;
      const value = control && !control.disabled ? control.value : current.get(name);
      if (typeof value === "string" && value.trim() !== "") params.set(name, value);
    }
    return params;
  }

  function syncNavigation(useControls = true) {
    const search = navigationParams(useControls).toString();
    for (const link of document.querySelectorAll("a[data-alix-nav]")) {
      const url = new URL(link.href, location.href);
      url.search = search;
      link.href = url.href;
    }
  }

  function initNavigation() {
    const header = document.querySelector("#app-header[data-shared-params]");
    if (!header) return;
    // The query is restored from the URL, but Reset must clear it.
    const q = document.getElementById("alix-q");
    if (q) {
      const value = q.value;
      q.defaultValue = "";
      q.value = value;
    }
    // Keep sticky tool panels below the two-line header, also when fonts load.
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        document.documentElement.style.setProperty("--alix-header-offset", header.offsetHeight + "px");
      }).observe(header);
    }
    const form = document.getElementById("alix-form");
    if (form && form.hasAttribute("data-url")) syncNavigation();
    // Search restores its own controls after fetching metadata. Until then,
    // the server-rendered links already carry the correct URL parameters.
    document.addEventListener("input", () => syncNavigation());
    document.addEventListener("change", () => syncNavigation());
    document.addEventListener("urlchange", () => syncNavigation());
    window.addEventListener("popstate", () => queueMicrotask(() => syncNavigation()));
    const select = document.querySelector("select[data-alix-corpus]");
    if (select) {
      select.addEventListener("change", () => {
        const url = new URL(select.value, location.href);
        url.search = navigationParams().toString();
        location.assign(url.href);
      });
    }
  }

  function liveAutosubmit(control) {
    if (!(control instanceof HTMLElement) || control.dataset.autosubmit !== "input") {
      return;
    }

    const form = control.form;
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-autosubmit")) {
      return;
    }

    cancelLiveSubmit(form);
    submitTimers.set(form, setTimeout(() => {
      submitTimers.delete(form);
      form.requestSubmit();
    }, LIVE_SUBMIT_DELAY));
  }

  function onInput(event) {
    const control = event.target;
    const id = control && control.id;

    if (control instanceof HTMLInputElement && control.type === "range") {
      updateRangeProgress(control);
    }

    if (id) {
      for (const output of document.querySelectorAll(`output[for~="${CSS.escape(id)}"]`)) {
        syncOutput(output);
      }
    }

    liveAutosubmit(control);
  }

  function onReset(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }

    cancelLiveSubmit(form);

    /* Native reset values are applied after the reset event. */
    queueMicrotask(() => {
      for (const control of form.elements) {
        if (control instanceof HTMLInputElement && control.type === "range") {
          updateRangeProgress(control);
        }
        if (control.id) {
          control.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      syncOutputs();
      if (form.hasAttribute("data-autosubmit")) {
        form.requestSubmit();
      }
    });
  }

  function onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (!form.hasAttribute("data-url")) {
      if (!event.defaultPrevented && form.id === "alix-form") {
        for (const [name, value] of navigationParams(false)) {
          if (form.elements.namedItem(name)) continue;
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = name;
          input.value = value;
          form.append(input);
        }
      }
      return;
    }

    event.preventDefault();
    cancelLiveSubmit(form);

    const url = serialize(form);
    history.replaceState(null, "", url);
    form.dispatchEvent(new CustomEvent("urlchange", {
      bubbles: true,
      detail: { url }
    }));
  }

  /**
   * Rewrites the current URL with the form's named values. Parameters owned by
   * the form are removed first, then non-empty values are appended, so an
   * emptied control falls back to the server default rather than pinning an
   * empty string in the URL.
   */
  function serialize(form) {
    const url = new URL(window.location.href);

    for (const control of form.elements) {
      if (control.name) {
        url.searchParams.delete(control.name);
      }
    }

    for (const [name, value] of new FormData(form)) {
      if (typeof value === "string" && value.trim() !== "") {
        url.searchParams.append(name, value);
      }
    }

    return url;
  }

  function syncOutput(output) {
    const ids = (output.getAttribute("for") || "").split(/\s+/).filter(Boolean);
    const values = [];

    for (const id of ids) {
      const control = document.getElementById(id);
      if (control && "value" in control) {
        values.push(control.value);
      }
    }

    if (values.length) {
      output.value = values.join(" ");
    }
  }

  function syncOutputs() {
    for (const output of document.querySelectorAll("output[for]")) {
      syncOutput(output);
    }
  }

  window.alixRangeProgress = updateRangeProgress;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  }
  else {
    init();
  }
})();
