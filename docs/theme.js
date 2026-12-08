// Light / night theme. The choice lives in <html data-theme>, is remembered in localStorage,
// and follows the phone's own setting until the person picks one.
const KEY = "oj2-theme";
const media = matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;
let fadeTimer;

const saved = () => { try { const v = localStorage.getItem(KEY); return v === "dark" || v === "light" ? v : null; } catch { return null; } };
export const currentTheme = () => (root.dataset.theme === "dark" ? "dark" : "light");

const syncAuto = () => document.querySelectorAll("[data-theme-auto]").forEach((b) => (b.hidden = saved() === null));

function apply(theme, animate) {
  if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-fade");
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove("theme-fade"), 450);
  }
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--paper").trim());
  document.querySelectorAll("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(theme === "dark")));
  syncAuto();
  document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
}

export function initTheme() {
  apply(saved() ?? (media.matches ? "dark" : "light"), false);
  media.addEventListener("change", () => { if (!saved()) apply(media.matches ? "dark" : "light", true); });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-theme-auto]")) {
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      apply(media.matches ? "dark" : "light", true);
      return;
    }
    if (!e.target.closest("[data-theme-toggle]")) return;
    const next = currentTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* private mode: the choice lasts until reload */ }
    apply(next, true);
  });
}
