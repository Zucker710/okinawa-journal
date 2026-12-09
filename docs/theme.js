// Light / night theme. The choice lives in <html data-theme>, is remembered in localStorage,
// and follows the phone's own setting until the person picks one.
const KEY = "oj2-theme";
const media = matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;
let fadeTimer;

const saved = () => { try { const v = localStorage.getItem(KEY); return v === "dark" || v === "light" ? v : null; } catch { return null; } };
export const currentTheme = () => (root.dataset.theme === "dark" ? "dark" : "light");

const LABEL = { auto: "跟隨手機", light: "淺色", dark: "深色" };
const sysTheme = () => (media.matches ? "dark" : "light");
// Three states: follow the phone (nothing saved) -> the opposite of the phone -> the phone's own value, pinned.
const mode = () => saved() ?? "auto";
function syncButtons() {
  const m = mode();
  document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
    b.dataset.mode = m;
    b.setAttribute("aria-label", `主題：${LABEL[m]}，點一下切換`);
  });
}

function apply(theme, animate) {
  if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-fade");
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove("theme-fade"), 450);
  }
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--paper").trim());
  syncButtons();
  document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
}

export function initTheme() {
  apply(saved() ?? (media.matches ? "dark" : "light"), false);
  media.addEventListener("change", () => { if (!saved()) apply(media.matches ? "dark" : "light", true); });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-theme-toggle]")) return;
    const sys = sysTheme();
    const m = mode();
    const next = m === "auto" ? (sys === "dark" ? "light" : "dark") : m === sys ? "auto" : sys;
    try { next === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, next); } catch { /* private mode: the choice lasts until reload */ }
    apply(next === "auto" ? sys : next, true);
    document.dispatchEvent(new CustomEvent("themenote", { detail: `主題：${LABEL[next]}` }));
  });
}
