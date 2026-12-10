// State, routing and events. Templates live in views.js, pure logic in lib.js.
import * as view from "./views.js";
import { initTheme } from "./theme.js";
import { esc, cleanChecks, cleanContacts, cleanForecast, nowNext, foodMatches, isDone, tourInfo, cleanTour, tourStep, japanDate, japanInstant } from "./lib.js";

const PAGES = { home: ["HOME", "旅行總覽"], itinerary: ["ITINERARY", "四日行程"], transport: ["TRANSPORT", "交通資訊"], food: ["FOOD", "美食地圖"], tickets: ["TICKETS", "票券與待辦"], budget: ["BUDGET", "旅費管理"], preparation: ["PREPARATION", "行前準備"] };
const ICONS = { home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>', itinerary: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h6"/>', transport: '<path d="M5 17h14l-1-9H6Z"/><path d="M7 17v3m10-3v3M8 10h8"/>', food: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3m-3 7v11m10-18v18m0-18c3 2 4 5 4 8h-4"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', bookings: '<path d="M4 6h16v14H4zM8 3v6m8-6v6M4 11h16"/>', budget: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18m-6 5h3"/>', preparation: '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>' };
// Trying the tour buttons in preview mode must not touch the real trip-day progress.
const KEYS = { checks: "okinawa-trip-checks", contacts: "oj2-contacts", weather: "oj2-weather", tour: "oj2-tour", motion: "oj2-motion" };

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ?now=2026-12-17T10:00:00+09:00 previews the Today card for any moment.
const preview = new URLSearchParams(location.search).get("now");
const now = () => (preview && !Number.isNaN(Date.parse(preview)) ? new Date(preview) : new Date());
if (preview) KEYS.tour += "-preview";

const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { toast("此瀏覽器無法儲存資料"); } };

// Saved values may be damaged or from an older version; drop anything with the wrong shape.
const state = {
  data: null, day: 1, filter: { bucket: "all", date: "all", access: "all" }, tab: "bookings",
  checks: cleanChecks(load(KEYS.checks, {})),
  contacts: cleanContacts(load(KEYS.contacts, [])),
  forecast: cleanForecast(load(KEYS.weather, null)),
  tour: load(KEYS.tour, null),
};

// The ink-dot sea is decoration: it loads after the journal and the page works without it.
let sea = null;
function paintMotion() {
  $$("[data-motion]").forEach((b) => { b.textContent = sea?.running ? "暫停動畫" : "播放動畫"; });
}
async function startSea() {
  try { sea = (await import("./sea.js")).createSea({ paused: load(KEYS.motion, "on") === "off" }); }
  catch (error) { console.error(error); }
  if (!sea) { document.documentElement.classList.add("no-sea"); return; }
  sea.page(route().page);
  paintMotion();
}

let toastTimer;
function toast(text) {
  const el = $("#toast");
  (document.querySelector("dialog[open]") || document.body).append(el);
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

document.addEventListener("themenote", (e) => toast(e.detail));

// One broken section must not blank the whole journal.
function paint(selector, template) {
  const el = $(selector);
  if (!el) return;
  try { el.innerHTML = template(); }
  catch (error) { console.error(error); el.innerHTML = '<div class="empty-state">這個區塊暫時無法顯示。<br><button type="button" class="soft-button" data-refresh>重新載入</button></div>'; }
}

const paintLive = () => paint("#home-live", () => view.homeLive(state.data, state.checks, now(), state.tour));
const paintWeather = () => paint("[data-weather]", () => view.weather(state.data, state.forecast));
const paintContacts = () => ["[data-emergency]", "#emergency-body"].forEach((target) => paint(target, () => view.emergency(state.data, state.contacts)));
const paintItinerary = () => paint("#page-itinerary", () => view.itinerary(state.data, state.day, now(), state.checks, state.tour));
const paintTickets = () => paint("#page-tickets", () => view.tickets(state.data, state.checks, state.tab, now()));
function applyFilter() {
  let shown = 0;
  $$(".food-card").forEach((c) => { c.hidden = !foodMatches(state.data.food[c.dataset.index], state.filter); if (!c.hidden) shown++; });
  $$(".food-day").forEach((d) => { d.hidden = !d.querySelector(".food-card:not([hidden])"); });
  $$("[data-food-filter]").forEach((b) => {
    const [key, value] = b.dataset.foodFilter.split(":");
    const on = state.filter[key] === value;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
  $("#food-count").textContent = shown ? `顯示 ${shown} 間` : "沒有符合的店家，請放寬篩選。";
}
const paintFoodCallouts = () => paint('[data-callouts="food"]', () => view.callouts(state.data, "food", state.checks));

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast("無法複製，請長按選取文字"); }
}

async function shareProgress() {
  const left = state.data.todo.filter((t) => !isDone(t, state.checks));
  const text = `沖繩行前待辦：完成 ${state.data.todo.length - left.length}／${state.data.todo.length}\n` + left.map((t) => "・" + t.task).join("\n");
  if (!navigator.share) return copy(text, "已複製進度摘要");
  try { await navigator.share({ text }); } catch { /* the user closed the share sheet */ }
}

function sheet(open, restoreFocus = true) {
  const panel = $("#more-sheet");
  const wasOpen = panel.classList.contains("open");
  for (const el of [$("#more-backdrop"), panel]) { el.classList.toggle("open", open); el.setAttribute("aria-hidden", !open); }
  panel.inert = !open;
  for (const el of [$(".app-shell"), $(".mobile-bottom")]) el.inert = open;
  $("[data-open-more]").setAttribute("aria-expanded", open);
  if (open) panel.querySelector("button").focus();
  else if (wasOpen && restoreFocus) $("[data-open-more]").focus();
}

// The address is "#page", "#itinerary/3" or "#tickets/todo", so Back and shared links restore the same view.
function route() {
  let [page, sub] = location.hash.slice(1).split("/");
  if (page === "bookings") page = "tickets"; // links saved from the earlier version
  return {
    page: PAGES[page] ? page : "home",
    day: page === "itinerary" && state.data.days.some((d) => d.day === Number(sub)) ? Number(sub) : null,
    tab: page === "tickets" ? (["todo", "spots", "coupons"].includes(sub) ? sub : "bookings") : null,
  };
}

function show({ page, day, tab }, focus) {
  if (tab && tab !== state.tab) { state.tab = tab; paintTickets(); }
  if (day && day !== state.day) { state.day = day; paintItinerary(); }
  sheet(false, false);
  $$("dialog[open]").forEach((d) => d.close());
  $$(".page").forEach((el) => el.classList.toggle("active", el.id === "page-" + page));
  $$("[data-nav]").forEach((el) => {
    el.classList.toggle("active", el.dataset.nav === page);
    if (el.dataset.nav === page) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
  });
  $("[data-open-more]").classList.toggle("active", ["transport", "budget", "preparation"].includes(page));
  [$("#desktop-page-label").textContent, $("#mobile-page-label").textContent] = PAGES[page];
  document.title = `${PAGES[page][1]}｜沖繩旅行手冊`;
  window.scrollTo(0, 0);
  sea?.page(page);
  const title = $(`#page-${page} h1`);
  if (focus && title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}

function go(page, day) {
  const sub = page === "itinerary" ? "/" + (day ?? state.day) : page === "tickets" && state.tab !== "bookings" ? "/" + state.tab : "";
  const hash = "#" + page + sub;
  if (location.hash !== hash) history.pushState(null, "", hash);
  show(route(), true);
}

function driverCard(id) {
  const p = state.data.places[id];
  $("#driver-body").innerHTML = `<p class="driver-ask" lang="ja">こちらまでお願いします。</p><p class="driver-name" lang="ja">${esc(p.ja)}</p>
    ${p.address ? `<p class="driver-address" lang="ja">${esc(p.address)}</p>` : ""}${p.phone ? `<p class="driver-address">TEL ${esc(p.phone)}</p>` : ""}${p.name === p.ja ? "" : `<p class="micro">${esc(p.name)}</p>`}<button type="button" class="soft-button" data-copy="${esc([p.ja, p.address].filter(Boolean).join(" "))}">複製日文${p.address ? "名稱與地址" : "名稱"}</button>`;
  $("#driver-dialog").showModal();
}

function setTask(id, done) {
  state.checks[id] = done;
  save(KEYS.checks, state.checks);
  if (id.startsWith("coupon:")) {
    // Only the coupon card changes; a full repaint would fold the open card.
    const card = $(`[data-task="${CSS.escape(id)}"]`)?.closest(".coupon");
    card?.classList.toggle("used", done);
    const name = card?.querySelector(".coupon-name");
    if (name) name.textContent = name.textContent.replace(" ・已用", "") + (done ? " ・已用" : "");
    toast(done ? "已標記用過" : "已取消");
    return;
  }
  paintLive();
  paintTickets();
  paintItinerary();
  paintFoodCallouts();
  // Repainting reorders the list; keep the keyboard where the user was.
  const box = $(`[data-task="${CSS.escape(id)}"]`);
  if (box?.offsetParent) box.focus({ preventScroll: true });
  sea?.redraw();
  toast(done ? "已標記完成" : "已取消完成狀態");
}

function updateTour(change) {
  const day = state.data.days.find((d) => d.date === japanDate(now()));
  const tour = day && tourInfo(day, now());
  if (!tour) return;
  state.tour = change(cleanTour(state.tour, day.date, tour.stops.length), tour.stops, day);
  save(KEYS.tour, state.tour);
  paintLive();
  paintItinerary();
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const hit = (attr) => event.target.closest(`[data-${attr}]`);
    let el;
    if ((el = hit("nav"))) go(el.dataset.nav);
    else if (hit("motion")) { if (sea) { save(KEYS.motion, sea.toggle() ? "on" : "off"); paintMotion(); } }
    else if (hit("sea-next")) sea?.next();
    else if (hit("spots")) { state.tab = "spots"; paintTickets(); go("tickets"); }
    else if (event.target.closest(".sea-stage.cover")) sea?.next();
    else if ((el = hit("day"))) {
      const day = Number(el.dataset.day);
      if (el.matches(".day-switch")) { state.day = day; paintItinerary(); history.replaceState(null, "", "#itinerary/" + day); $(`.day-switch[data-day="${day}"]`).focus({ preventScroll: true }); }
      else go("itinerary", day);
    }
    else if ((el = hit("tab"))) {
      state.tab = el.dataset.tab;
      paintTickets();
      history.replaceState(null, "", "#tickets" + (state.tab === "bookings" ? "" : "/" + state.tab));
      $(`[data-tab="${state.tab}"]`).focus({ preventScroll: true });
    }
    else if ((el = hit("tour"))) {
      const action = el.dataset.tour;
      updateTour((s, stops) => tourStep(s, action, now(), stops));
      $("#home-live .tour .primary-button")?.focus({ preventScroll: true });
    }
    else if ((el = hit("food-filter"))) { const [key, value] = el.dataset.foodFilter.split(":"); state.filter[key] = value; applyFilter(); }
    else if ((el = hit("copy"))) copy(el.dataset.copy, "已複製");
    else if (hit("share")) shareProgress();
    else if ((el = hit("driver"))) driverCard(el.dataset.driver);
    else if ((el = hit("done"))) setTask(el.dataset.done, true);
    else if ((el = hit("remove-contact"))) { state.contacts.splice(Number(el.dataset.removeContact), 1); save(KEYS.contacts, state.contacts); paintContacts(); }
    else if (hit("emergency-open")) $("#emergency-dialog").showModal();
    else if (hit("close-dialog")) event.target.closest("dialog").close();
    else if (hit("open-more")) sheet(true);
    else if (hit("close-more")) sheet(false);
    else if (hit("refresh")) location.reload();
    else if (event.target.matches("dialog")) event.target.close(); // tap outside the sheet
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-task]")) setTask(event.target.dataset.task, event.target.checked);
    const clock = event.target.matches("[data-tour-time]") && event.target.value;
    if (clock) updateTour((s, stops, day) => ({ ...s, back: japanInstant(day.date, clock) }));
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
  window.addEventListener("popstate", () => show(route(), true));
  window.addEventListener("hashchange", () => show(route(), false));
  window.addEventListener("error", () => toast("發生錯誤，請按更新再試一次"));
  window.addEventListener("unhandledrejection", () => toast("發生錯誤，請按更新再試一次"));
  $(".skip-link").addEventListener("click", (e) => { e.preventDefault(); $(".page.active h1")?.setAttribute("tabindex", "-1"); $(".page.active h1")?.focus(); });
  // Keep the Today card current while the page stays open or comes back to the foreground.
  // The itinerary is repainted only when the next stop changes, so opened notes stay open.
  const nextKey = () => state.data.days.map((d) => nowNext(d, now()).next?.title).join("|");
  let lastKey = nextKey();
  // Do not repaint while the guide's time is being typed.
  const tick = () => { if (!document.activeElement?.matches("[data-tour-time]")) paintLive(); };
  setInterval(() => { tick(); if (lastKey !== (lastKey = nextKey())) paintItinerary(); }, 15e3);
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
  initTheme();
  $$("[data-icon]").forEach((el) => { el.innerHTML = `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.icon]}</svg>`; });
  let fromCache = false;
  try {
    const response = await fetch("./data/trip.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    fromCache = response.headers.has("x-from-cache");
    state.data = await response.json();
    if (!Array.isArray(state.data?.days) || !state.data.days.length) throw new Error("unexpected data shape");
  } catch (error) {
    console.error(error);
    $("#page-home").innerHTML = '<div class="loading-shell"><h1>旅行資料暫時無法載入</h1><p>請確認網路後重新整理。</p><button type="button" class="primary-button" data-refresh>重新載入</button><p>緊急：警察 <a href="tel:110">110</a>、消防／救護 <a href="tel:119">119</a></p></div>';
    document.addEventListener("click", (e) => { if (e.target.closest("[data-refresh]")) location.reload(); });
    return;
  }
  const today = state.data.days.find((d) => d.date === new Date(now().getTime() + 9 * 3600e3).toISOString().slice(0, 10));
  state.day = today?.day ?? 1;

  paint("#page-home", () => view.home(state.data, now()));
  paintItinerary();
  for (const name of ["transport", "food", "budget", "preparation"]) paint("#page-" + name, () => view[name](state.data));
  paintContacts();
  paintTickets();
  paintLive();
  paintWeather();
  paintFoodCallouts();
  applyFilter();
  bindEvents();
  sheet(false, false);
  show(route(), false);

  showConnection(fromCache);
  window.addEventListener("online", () => showConnection(false));
  window.addEventListener("offline", () => showConnection(false));
  refreshWeather();
  requestAnimationFrame(() => setTimeout(startSea, 0));
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener("controllerchange", () => { $("#update-banner").hidden = false; });
  navigator.serviceWorker?.register("./sw.js").then((r) => r.update()).catch(() => {});
}

init();
