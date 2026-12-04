// State, routing and events. Templates live in views.js, pure logic in lib.js.
import * as view from "./views.js";
import { esc } from "./lib.js";

const PAGES = { home: ["HOME", "旅行總覽"], itinerary: ["ITINERARY", "四日行程"], transport: ["TRANSPORT", "交通資訊"], food: ["FOOD", "美食地圖"], bookings: ["BOOKINGS", "預約資訊"], budget: ["BUDGET", "旅費管理"], preparation: ["PREPARATION", "行前準備"] };
const ICONS = { home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>', itinerary: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/>', transport: '<path d="M5 17h14l-1-9H6Z"/><path d="M7 17v3m10-3v3M8 10h8"/>', food: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3m-3 7v11m10-18v18m0-18c3 2 4 5 4 8h-4"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', bookings: '<path d="M4 6h16v14H4zM8 3v6m8-6v6M4 11h16"/>', budget: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18m-6 5h3"/>', preparation: '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>' };
const KEYS = { checks: "okinawa-trip-checks", contacts: "oj2-contacts", weather: "oj2-weather" };

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ?now=2026-12-17T10:00:00+09:00 previews the Today card for any moment.
const preview = new URLSearchParams(location.search).get("now");
const now = () => (preview && !Number.isNaN(Date.parse(preview)) ? new Date(preview) : new Date());

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast("此瀏覽器無法儲存資料"); } };

const state = { data: null, day: 1, filter: "all", checks: load(KEYS.checks, {}), contacts: load(KEYS.contacts, []), forecast: load(KEYS.weather, null) };

let toastTimer;
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

// One broken section must not blank the whole journal.
function paint(selector, template) {
  const el = $(selector);
  if (!el) return;
  try { el.innerHTML = template(); }
  catch (error) { console.error(error); el.innerHTML = '<div class="empty-state">這個區塊暫時無法顯示。</div>'; }
}

const paintLive = () => paint("#home-live", () => view.homeLive(state.data, state.checks, now()));
const paintWeather = () => paint("[data-weather]", () => view.weather(state.data, state.forecast));
const paintContacts = () => $$("[data-emergency], #emergency-body").forEach((el) => { el.innerHTML = view.emergency(state.data, state.contacts); });
const paintItinerary = () => paint("#page-itinerary", () => view.itinerary(state.data, state.day));
const paintPreparation = () => { paint("#page-preparation", () => view.preparation(state.data, state.checks)); paintContacts(); };
function applyFilter() {
  $$(".food-card").forEach((c) => { c.hidden = state.filter !== "all" && c.dataset.bucket !== state.filter; });
  $$("[data-food-filter]").forEach((b) => { b.classList.toggle("active", b.dataset.foodFilter === state.filter); b.setAttribute("aria-pressed", b.dataset.foodFilter === state.filter); });
}

function sheet(open) {
  for (const el of [$("#more-backdrop"), $("#more-sheet")]) { el.classList.toggle("open", open); el.setAttribute("aria-hidden", !open); }
  $("[data-open-more]").setAttribute("aria-expanded", open);
}

function setPage(page, updateHash = true) {
  if (!PAGES[page]) return;
  $$(".page").forEach((el) => el.classList.toggle("active", el.id === "page-" + page));
  $$("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === page));
  $("[data-open-more]").classList.toggle("active", ["bookings", "budget", "preparation"].includes(page));
  [$("#desktop-page-label").textContent, $("#mobile-page-label").textContent] = PAGES[page];
  if (updateHash) history.replaceState(null, "", "#" + page);
  sheet(false);
  window.scrollTo(0, 0);
}

function driverCard(id) {
  const p = state.data.places[id];
  $("#driver-body").innerHTML = `<p class="driver-ask" lang="ja">こちらまでお願いします。</p><p class="driver-name" lang="ja">${esc(p.ja)}</p>
    ${p.address ? `<p class="driver-address" lang="ja">${esc(p.address)}</p>` : ""}${p.phone ? `<p class="driver-address">TEL ${esc(p.phone)}</p>` : ""}<p class="micro">${esc(p.name)}</p>`;
  $("#driver-dialog").showModal();
}

function setTask(id, done) {
  state.checks[id] = done;
  save(KEYS.checks, state.checks);
  paintLive();
  paintPreparation();
  toast(done ? "已標記完成" : "已取消完成狀態");
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const hit = (attr) => event.target.closest(`[data-${attr}]`);
    let el;
    if ((el = hit("nav"))) setPage(el.dataset.nav);
    else if ((el = hit("day"))) { state.day = Number(el.dataset.day); paintItinerary(); if (el.closest("#page-home")) setPage("itinerary"); }
    else if ((el = hit("food-filter"))) { state.filter = el.dataset.foodFilter; applyFilter(); }
    else if ((el = hit("driver"))) driverCard(el.dataset.driver);
    else if ((el = hit("done"))) setTask(el.dataset.done, true);
    else if ((el = hit("remove-contact"))) { state.contacts.splice(Number(el.dataset.removeContact), 1); save(KEYS.contacts, state.contacts); paintContacts(); }
    else if (hit("emergency-open")) $("#emergency-dialog").showModal();
    else if (hit("close-dialog")) event.target.closest("dialog").close();
    else if (hit("open-more")) sheet(true);
    else if (hit("close-more")) sheet(false);
    else if (hit("refresh")) location.reload();
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-task]")) setTask(event.target.dataset.task, event.target.checked);
  });
  document.addEventListener("submit", (event) => {
    if (!event.target.matches("[data-contact-form]")) return;
    event.preventDefault();
    const form = new FormData(event.target);
    state.contacts.push({ label: form.get("label").trim(), tel: form.get("tel").replace(/\s/g, "") });
    save(KEYS.contacts, state.contacts);
    paintContacts();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") sheet(false); });
  window.addEventListener("hashchange", () => setPage(location.hash.slice(1), false));
  // Keep the Today card current while the page stays open or comes back to the foreground.
  setInterval(paintLive, 60e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { paintLive(); refreshWeather(); } });
}

const WEATHER_TEXT = [[0, "晴"], [3, "多雲"], [48, "有霧"], [57, "毛毛雨"], [67, "降雨"], [77, "降雪"], [82, "陣雨"], [99, "雷雨"]];
async function refreshWeather() {
  const { latitude, longitude } = state.data.weather;
  if (state.forecast && Date.now() - Date.parse(state.forecast.fetched) < 3 * 3600e3) return;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=16`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return;
    const { daily } = await response.json();
    state.forecast = {
      fetched: new Date().toISOString(),
      days: daily.time.map((date, i) => ({ date, max: daily.temperature_2m_max[i], min: daily.temperature_2m_min[i], rain: daily.precipitation_probability_max[i], text: (WEATHER_TEXT.find(([c]) => daily.weather_code[i] <= c) || [0, "—"])[1] })),
    };
    save(KEYS.weather, state.forecast);
    paintWeather();
  } catch { /* offline: keep the cached forecast */ }
}

function showConnection(fromCache) {
  const el = $("#offline-banner");
  const offline = !navigator.onLine;
  el.hidden = !(offline || fromCache);
  el.textContent = (offline ? "目前離線" : "網路緩慢或不穩") + `，顯示手機內的離線版本（資料更新日 ${state.data?.meta.updated ?? "—"}）。`;
}

async function init() {
  $$("[data-icon]").forEach((el) => { el.innerHTML = `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.icon]}</svg>`; });
  let fromCache = false;
  try {
    const response = await fetch("./data/trip.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    fromCache = response.headers.has("x-from-cache");
    state.data = await response.json();
  } catch (error) {
    console.error(error);
    $("#page-home").innerHTML = '<div class="loading-shell"><h1>旅行資料暫時無法載入</h1><p>請確認網路後重新整理。</p><button type="button" class="primary-button" data-refresh>重新載入</button></div>';
    document.addEventListener("click", (e) => { if (e.target.closest("[data-refresh]")) location.reload(); });
    return;
  }
  const today = state.data.days.find((d) => d.date === new Date(now().getTime() + 9 * 3600e3).toISOString().slice(0, 10));
  state.day = today?.day ?? 1;

  paint("#page-home", () => view.home(state.data));
  paintItinerary();
  for (const name of ["transport", "food", "bookings", "budget"]) paint("#page-" + name, () => view[name](state.data));
  paintPreparation();
  paintLive();
  paintWeather();
  applyFilter();
  bindEvents();
  setPage(PAGES[location.hash.slice(1)] ? location.hash.slice(1) : "home", false);

  showConnection(fromCache);
  window.addEventListener("online", () => showConnection(false));
  window.addEventListener("offline", () => showConnection(false));
  refreshWeather();
  navigator.serviceWorker?.register("./sw.js").then((r) => r.update()).catch(() => {});
}

init();
