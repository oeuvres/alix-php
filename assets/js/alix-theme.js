"use strict";

/**
 * Restore the preferred palette before the stylesheets load.
 * Without a saved preference, CSS follows the system color scheme.
 */
(() => {
  const key = "alix-theme";
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  let preference = null;

  try {
    const saved = localStorage.getItem(key);
    if (saved === "light" || saved === "dark") preference = saved;
  } catch {
    // Storage can be unavailable; the switch still works on this page.
  }

  const apply = () => {
    root.classList.toggle("light", preference === "light");
    root.classList.toggle("dark", preference === "dark");
  };

  const isDark = () =>
    preference === "dark" || (preference === null && system.matches);

  apply();

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("alix-theme-toggle");
    if (!button) return;

    const updateButton = () => {
      const dark = isDark();
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Passer au thème clair" : "Passer au thème sombre";
    };

    button.addEventListener("click", () => {
      preference = isDark() ? "light" : "dark";
      apply();
      updateButton();
      try {
        localStorage.setItem(key, preference);
      } catch {
        // Keep the new palette for the current page.
      }
    });

    system.addEventListener("change", updateButton);
    updateButton();
    button.hidden = false;
  }, { once: true });
})();
