// Page templates. Every dynamic value goes through esc().
import { STATUS, PAYMENT, esc, money, fmtDate, fmtInstant, tripPhase, nowNext, untilStart, japanDate, isDone, timeLeft, mapUrl, routeUrl, dayRoute, tourInfo, cleanTour, japanClock } from "./lib.js";
import { islandMap } from "./art.js";
import { dayIcon, foodIcon, stampIcon } from "./icons.js";

const pill = (text, kind = "") => `<span class="pill ${kind}">${esc(text)}</span>`;
const statusPill = (s) => (s ? pill(`${STATUS[s][2]} ${STATUS[s][0]}`, STATUS[s][1]) : "");
const ja = (text) => (/[ぁ-んァ-ヶ]/.test(text) ? ` lang="ja"` : "");
const ext = (url, label) => `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} <span aria-hidden="true">↗</span><span class="sr-only">（另開新視窗）</span></a>`;
const heading = (en, title, desc) => `<div class="page-heading"><div><div class="en-title">${en}</div><h1>${title}</h1><p>${desc}</p></div></div>`;
const section = (title, desc = "", aside = "") => `<div class="section-head"><div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ""}</div>${aside}</div>`;
const accordion = (title, body) => `<details class="accordion"><summary>${esc(title)}</summary><div class="accordion-body">${body}</div></details>`;
const CALLOUT = { info: "提醒", warning: "注意", critical: "重要" };
const callout = (level, text, title = CALLOUT[level]) => `<div class="inline-note ${level}"><b>${esc(title)}</b>${esc(text)}</div>`;
// The full note sits where it is acted on (that day's itinerary and live card);
// the food and tickets pages only carry a one-line pointer to it.
const BRIEF = new Set(["food", "tickets"]);
export function callouts(data, where, checks) {
  return data.callouts.filter((c) => c.appears_on.includes(where)).map((c) => {
    const task = data.todo.find((t) => t.id === c.task);
    const done = task && isDone(task, checks);
    if (BRIEF.has(where)) {
      const day = data.days.find((d) => c.appears_on.includes("day" + d.day));
      return `<div class="inline-note warning slim" data-callout="${esc(c.id)}"><b>${esc(c.title)}</b>
        ${done ? pill("✓ 已完成", "done") : ""}${day ? `<button type="button" class="link-button" data-day="${day.day}">看 ${fmtDate(day.date)} 行程</button>` : ""}</div>`;
    }
    return `<div class="inline-note ${c.severity}" data-callout="${esc(c.id)}"><b>${esc(c.title)}</b>${esc(c.body)}
      <div class="food-actions">${c.url ? ext(c.url, "App 點餐說明") : ""}${task ? (done ? pill("✓ 已完成", "done") : `<button type="button" class="link-button" data-done="${esc(task.id)}">下單後標記完成</button>`) : ""}</div></div>`;
  }).join("");
}
const paragraphs = (list) => list.map((x) => `<p>• ${esc(x)}</p>`).join("");

function placeActions(data, id) {
  const p = data.places[id];
  if (!p || p.area) return "";
  return `<div class="food-actions">${ext(mapUrl(p.query), "地圖")}<button type="button" class="link-button" data-driver="${esc(id)}">給司機看</button></div>`;
}

// The place line is only worth showing when it says something the title does not.
const plain = (text) => String(text).replace(/[\s／/（）()「」・·＋+]/g, "").toLowerCase();
const repeats = (title, name) => plain(title).includes(plain(name.replace(/（[^）]*）/g, ""))) || plain(name).includes(plain(title));
function stopChips(data, id, title) {
  const p = data.places[id];
  if (!p || p.area) return "";
  return `<a class="chip" href="${esc(mapUrl(p.query))}" target="_blank" rel="noopener" aria-label="地圖：${esc(title)}（另開新視窗）">地圖</a><button type="button" class="chip" data-driver="${esc(id)}" aria-label="給司機看：${esc(title)}">司機</button>`;
}

/* ---------- Home ---------- */
export function home(data, now) {
  const phase = tripPhase(data.meta, now);
  const before = phase.phase === "before";
  // Flights matter most on arrival and departure day, so the box opens itself then.
  const open = phase.phase === "during" && [data.meta.start, data.meta.end].includes(phase.today);
  const { outbound, return: back, airline } = data.flights;
  const hotel = data.places[data.hotel.place];
  const flight = (f, label) => `<div class="small">${label} · ${fmtDate(f.date)} · ${esc(f.flight_number)}</div>
    <div class="flight-row"><div><div class="airport-code">${f.from}</div></div>
    <div class="flight-middle"><span>${f.departure_local} → ${f.arrival_local}</span><div class="flight-line"></div><small class="micro">${esc(f.aircraft)} · ${esc(f.cabin_class)}</small></div>
    <div style="text-align:right"><div class="airport-code">${f.to}</div></div></div>`;
  const live = `<div id="home-live"></div>`;
  const weatherBlock = section("天氣預報", "那霸") + `<section class="card" data-weather></section>`;
  const stage = (kind, label, extra = "") => `<section class="sea-stage ${kind}" data-sea="${kind.split(" ")[0]}" aria-label="${label}"><div class="sea-slot"></div>${extra}</section>`;
  const tools = `<div class="sea-tools"><button type="button" class="soft-button" data-sea-next>換個圖案</button><button type="button" class="soft-button" data-motion>暫停動畫</button></div>`;
  const guardian = stage("shisa", "墨點風獅爺", `<p class="sea-caption"><b>風獅爺</b>祝四個人一路平安</p><div class="sea-tools"><button type="button" class="soft-button" data-motion>暫停動畫</button></div>`);
  const spots = `<section class="card spot-link"><div><div class="card-title">吉伊卡哇踩點清單</div><p class="small">${data.spots.length} 個點，含時間、地圖與打勾。</p></div><button type="button" class="soft-button" data-spots>打開清單</button></section>`;
  const cover = `<section class="hero" aria-label="沖繩旅行封面"><div class="hero-copy">
      <h2>把海風，<br>留進四日旅程。</h2><p class="hero-desc">紅色虛線是第 3 天的巴士路線，圖章上的數字是停靠順序。</p>
      <button type="button" class="soft-button" data-day="3">看第 3 天行程</button></div>
      <div class="hero-visual">${islandMap()}</div></section>`;
  return heading("THE JOURNEY AT A GLANCE", "沖繩四日・海島旅行手冊", `${data.meta.travelers} 人同行｜${fmtDate(data.meta.start)}–${fmtDate(data.meta.end)}｜不自駕`) +
    stage(before ? "cover" : "cover compact", "墨點海洋：鯨鯊與海龜", tools) + live + spots + weatherBlock + cover +
    `<details class="accordion trip-info"${open ? " open" : ""}><summary><span>航班與住宿<small>${fmtDate(outbound.date)} ${esc(outbound.departure_local)} ${outbound.from}→${outbound.to}　${fmtDate(back.date)} ${esc(back.departure_local)} ${back.from}→${back.to}　${esc(hotel.name)}</small></span></summary><div class="accordion-body"><div class="grid"><section class="card span-7"><div class="card-title">✈ ${esc(airline)}</div>${flight(outbound, "去程")}<div class="rule"></div>${flight(back, "回程")}<p class="micro">起降時間均為當地時間。</p></section>
      <section class="card span-5"><div class="card-kicker">ACCOMMODATION</div><div class="hotel-name">${esc(hotel.name)}</div>
      <p class="small">${fmtDate(data.hotel.check_in)} 入住至 ${fmtDate(data.hotel.check_out)} 退房 · ${esc(data.hotel.station_walk)}</p>
      <p class="small" lang="ja">${esc(hotel.address)}</p>${placeActions(data, data.hotel.place)}</section></div></div></details>` +
    section("四日行程速覽") +
    `<div class="overview-days">${data.days.map((d) => `<article class="day-preview"><button type="button" data-day="${d.day}"><span class="day-no">DAY 0${d.day}</span><div class="day-date">${fmtDate(d.date)}</div><b>${esc(d.theme)}</b></button></article>`).join("")}</div>` + guardian;
}

const anchors = (day) => (day.anchors ? `<div class="inline-note info"><b>今天的固定時間</b>${day.anchors.map((a) => `${esc(a.time)} ${esc(a.title)}`).join("；")}</div>` : "");

function deadlineRows(data, checks, now, phase, limit) {
  const rows = [
    // A deadline tied to a task is shown once, as the task.
    ...data.deadlines.filter((d) => !d.task).map((d) => ({ at: d.at, title: d.title, note: d.note, url: d.url, label: "詳情", opens: d.opens })),
    ...data.todo.filter((t) => t.due && !isDone(t, checks)).map((t) => ({ at: t.due, title: t.task, note: t.due_label, url: t.cta?.url, label: t.cta?.label, task: t.id, opens: t.opens })),
  ]
    // Overdue tasks stay visible before departure; during the trip they drop off after a day.
    .filter((d) => new Date(d.at) > now || (d.task && (phase === "before" || now - new Date(d.at) < 86400e3)))
    .sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, limit);
  return rows.length ? `<div class="action-list">${rows.map((d) => `<div class="deadline-row"><div><b>${esc(d.title)}</b><small>${fmtInstant(d.at)}${d.note ? " · " + esc(d.note) : ""}</small></div>
      <div class="deadline-actions">${pill(timeLeft(d.at, now, d.opens), new Date(d.at) - now < 72 * 3600e3 ? "accent" : "estimate")}${d.url ? ext(d.url, d.label || "開啟") : ""}${d.task ? `<button type="button" class="link-button" data-done="${esc(d.task)}">標記完成</button>` : ""}</div></div>`).join("")}</div>` : "";
}

function tourPanel(data, day, tour, saved, checks, now) {
  const { stops, endItem } = tour;
  const state = cleanTour(saved, day.date, stops.length);
  const stop = stops[state.stop];
  const steps = `<ol class="tour-steps" aria-label="停靠進度">${stops.map((s, n) => `<li class="${n < state.stop ? "done" : n === state.stop ? "current" : ""}"${n === state.stop ? ' aria-current="step"' : ""}><i>${n + 1}</i><span class="sr-only">${esc(s.title)}${n < state.stop ? "（已離開）" : ""}</span></li>`).join("")}</ol>`;
  const undo = state.stop || state.arrived ? `<button type="button" class="link-button" data-tour="undo">按錯了，回上一步</button>` : "";
  if (!stop) return `<div class="tour">${steps}<div class="now-block"><div class="card-kicker">回程</div><h3>${esc(endItem.title)} · ${esc(endItem.time)}</h3><p class="small">${esc(endItem.note || "")}</p>${placeActions(data, endItem.place)}</div>${undo}</div>`;
  let body;
  if (!state.arrived) {
    body = `<div class="card-kicker">前往第 ${state.stop + 1} 站</div><h3>${esc(stop.title)}</h3><p class="small">${esc(stop.note || "")}</p>
      <button type="button" class="primary-button" data-tour="arrive">我們到了</button>`;
  } else {
    const left = state.back ? Math.ceil((state.back - now) / 60e3) : null;
    body = `<div class="card-kicker">現在在第 ${state.stop + 1} 站</div><h3>${esc(stop.title)}</h3>
      ${left === null ? `<p class="small">請填入導遊宣布的集合時間。</p>` : `<p class="countdown ${left <= 5 ? "urgent" : ""}">${left > 0 ? `剩 ${left} 分鐘` : left === 0 ? "集合時間到了" : `超過 ${-left} 分鐘`}<small>${japanClock(state.back)} 前回到車上</small></p>`}
      <label class="back-time">導遊說的集合時間<input type="time" data-tour-time value="${state.back ? japanClock(state.back) : ""}"></label>
      <p class="micro">未填時依表定停留 ${stop.stay} 分鐘推算，一律以導遊宣布為準。</p>
      <button type="button" class="primary-button" data-tour="leave">上車了，往下一站</button>`;
  }
  return `<div class="tour">${steps}<div class="now-block">${body}${placeActions(data, stop.place)}</div>${stop.place === data.kouri.place ? callouts(data, "day" + day.day, checks) : ""}${undo}</div>`;
}

/** The part of the home page that changes with time, checklist and tour progress. */
export function homeLive(data, checks, now, saved) {
  const phase = tripPhase(data.meta, now);
  if (phase.phase === "after") return `<section class="card today-card"><div class="card-title">旅程已結束</div><p class="small">歡迎回家。可到「旅費管理」整理支出。</p></section>`;
  if (phase.phase === "before") {
    const high = data.todo.filter((t) => t.priority === "high");
    const done = high.filter((t) => isDone(t, checks)).length;
    return `<section class="card today-card"><div class="card-kicker">距離出發還有 ${phase.days} 天</div><div class="readiness"><div class="ring" style="--p:${(done / high.length) * 100}" aria-hidden="true"></div><div class="card-title">高優先事項 ${done}／${high.length} 完成</div></div>
      <p class="small">接下來要做的事（日本時間）</p>${deadlineRows(data, checks, now, "before", 4)}</section>`;
  }
  const day = data.days.find((d) => d.date === phase.today);
  const tour = tourInfo(day, now);
  let body;
  if (tour?.active) body = tourPanel(data, day, tour, saved, checks, now);
  else {
    const { current, previous, between, next } = nowNext(day, now);
    const block = (label, item) => item ? `<div class="now-block"><div class="card-kicker">${label} · ${esc(item.time)}${label === "下一站" ? " · " + untilStart(day, item, now) : ""}</div><h3>${esc(item.title)}</h3>${item.note ? `<p class="small">${esc(item.note)}</p>` : ""}${statusPill(item.status)}${placeActions(data, item.place)}</div>` : "";
    body = `<div class="now-grid">${block("現在", current) || block("上一項", previous)}${block("下一站", next)}</div>` +
      (between.length ? `<p class="small"><b>期間行程（時間未定）：</b>${between.map((i) => esc(i.title)).join(" → ")}</p>` : "") +
      (!next ? `<p class="small">今天沒有其他固定時間的行程。</p>` : "");
  }
  const upcoming = deadlineRows(data, checks, now, "during", 3);
  return `<section class="card today-card"><div class="card-title">TODAY · DAY 0${day.day} ${esc(day.theme)}</div>${anchors(day)}${body}
      <button type="button" class="soft-button" data-day="${day.day}">看完整時間軸</button></section>` + (upcoming ? section("接下來的期限", "日本時間") + upcoming : "");
}

export function weather(data, forecast) {
  const { start, end } = data.meta;
  const live = (forecast?.days || []).filter((d) => d.date >= start && d.date <= end);
  const snap = data.weather.snapshot;
  const rows = live.length ? live : snap?.days.filter((d) => d.date >= start && d.date <= end) || [];
  const cards = (list) => `<div class="overview-days">${list.map((d) => `<div class="day-preview"><span class="day-no">${fmtDate(d.date)}</span><div class="day-date">${Math.round(d.max)}° / ${Math.round(d.min)}°</div><p>${esc(d.text)} · 降雨機率 ${d.rain ?? "—"}%</p></div>`).join("")}</div>`;
  let body;
  if (live.length) {
    body = cards(live) + `<p class="micro">${live.length < data.days.length ? "預報尚未涵蓋全部旅程日。" : ""}更新於 ${fmtInstant(forecast.fetched)}（日本時間）· 資料來源 ${ext("https://open-meteo.com/", "Open-Meteo")}</p>`;
  } else if (rows.length) {
    body = cards(rows) + `<p class="micro">離線備援：${fmtInstant(snap.source.issued)}（日本時間）發表的預報 · ${ext(snap.source.url, snap.source.label)}。連上網路後會自動換成最新預報。</p>`;
  } else {
    body = `<p class="small">目前沒有旅程日期的預報（約出發前兩週內才會涵蓋，且需要連線）。</p>`;
  }
  return body + `<p class="micro">${esc(data.weather.normal)}</p>`;
}

/* ---------- Itinerary ---------- */
function stopMeta(data, day, item, index) {
  const name = data.places[item.place]?.name;
  const label = [name && !repeats(item.title, name) ? name : "", item.fee || ""].filter(Boolean).join(" · ");
  const status = statusPill(item.status) + (item.next ? pill("下一站", "ocean") : "");
  return (label ? `<div class="location-line">${esc(label)}</div>` : "") + (status ? `<div class="stop-status">${status}</div>` : "");
}
export function itinerary(data, number, now, checks, saved) {
  const day = data.days.find((d) => d.day === number) || data.days[0];
  const today = day.date === japanDate(now);
  const tour = today ? tourInfo(day, now) : null;
  const upcoming = !today ? null : tour?.active ? tour.stops[cleanTour(saved, day.date, tour.stops.length).stop] || tour.endItem : nowNext(day, now).next;
  const placeOf = (i) => (data.places[i?.place]?.area ? null : data.places[i?.place]);
  const timeline = day.items.map((i, index) => {
    const from = placeOf(day.items[index - 1]), to = placeOf(i);
    const leg = i.transit ? `<p class="transit"><b>前往方式：</b>${esc(i.transit)} ${from && to ? ext(routeUrl(from.query, to.query), "查路線") : ""}</p>` : "";
    return `<li class="timeline-item ${i.kind === "transport" ? "transport" : i.important ? "important" : ""}${i === upcoming ? " next" : ""}">
    <div class="timeline-time${i.start ? "" : " words"}">${esc(i.time)}</div><div class="timeline-rail" aria-hidden="true"><i class="timeline-dot"></i></div>
    <div class="timeline-copy">${leg}<div class="stop-head"><h3>${esc(i.title)}</h3>${i.tz || i.place === day.items[index - 1]?.place ? "" : stopChips(data, i.place, i.title)}</div>
    ${stopMeta(data, day, { ...i, next: i === upcoming }, index)}
    ${i.note ? `<p>${esc(i.note)}</p>` : ""}${i.detail ? `<details><summary>展開重要提醒</summary><p>${esc(i.detail)}</p></details>` : ""}
    ${i.place === data.kouri.place ? callouts(data, "day" + day.day, checks) : ""}</div></li>`;
  }).join("");
  const stops = day.items.filter((i) => !i.tz).map((i) => placeOf(i)?.query).filter((q, n, all) => q && q !== all[n - 1]);
  const whole = dayRoute(stops);
  return heading("FOUR DAYS IN OKINAWA", "四日行程", "切換日期查看活動、移動與重要提醒。") +
    `<div class="day-switcher">${data.days.map((d) => `<button type="button" class="day-switch ${d === day ? "active" : ""}" aria-pressed="${d === day}" data-day="${d.day}">DAY 0${d.day}<small>${fmtDate(d.date)}</small></button>`).join("")}</div>
    <div class="timeline-shell"><div class="timeline-heading"><div><div class="eyebrow">DAY 0${day.day} · ${fmtDate(day.date)}</div><h2>${esc(day.theme)}</h2>${pill(day.badge, "ocean")}</div>${dayIcon(day.icon, `第 ${day.day} 天插圖`)}</div>
    <p class="micro">✓ 已確認／已訂 · ! 待確認 · ~ 估算</p>${whole ? `<p>${ext(whole, "在地圖看當天全部地點")}</p>` : ""}${anchors(day)}
    <ol class="timeline-list">${timeline}</ol>
    <div class="day-notes">${day.notes.map((n) => callout("info", n)).join("")}</div></div>`;
}

/* ---------- Transport ---------- */
const LEG_ICON = {
  rail: `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l2-4M15 21l-2-4"/><path d="M9 14h.01M15 14h.01"/></svg>`,
  taxi: `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 16 1.500-6h11L19 16M4 16h16v3H4zM7 19v2M17 19v2M10 6h4"/><path d="M7.500 13h.01M16.500 13h.01"/></svg>`,
};
const legIcons = (kind) => (kind === "mixed" ? LEG_ICON.rail + LEG_ICON.taxi : LEG_ICON[kind]);
const routeCard = (r) => `<article class="route-card"><div class="route-line">
    <div class="route-stop"><i aria-hidden="true"></i><b>${esc(r.origin)}</b></div>
    <div class="route-leg ${r.kind}"><span class="leg-icons">${legIcons(r.kind)}</span><div><b>${esc(r.mode)}</b>${r.time ? `<span>${esc(r.time)}</span>` : ""}${r.fare ? `<span>${esc(r.fare)}</span>` : ""}</div></div>
    <div class="route-stop"><i aria-hidden="true"></i><b>${esc(r.destination)}</b></div></div>
  <details class="route-more"><summary>備註與備選</summary><div class="food-detail-body">${r.tip ? callout("info", r.tip, "決定前看一下") : ""}<p>${esc(r.status)}。${esc(r.note)}</p><p><b>備選：</b>${esc(r.alternative)}</p><p>${ext(routeUrl(r.origin, r.destination), "Google Maps 路線")}</p></div></details></article>`;
export function transport(data) {
  const days = [...new Set(data.transport.routes.map((r) => r.day))].sort((x, y) => x - y);
  return heading("GETTING AROUND", "交通資訊", "四人同行、不自駕。費用僅供參考，不是固定車資。") +
    `<section class="card">${paragraphs(data.transport.principles)}</section>` +
    days.map((n) => {
      const day = data.days.find((d) => d.day === n);
      return section(`Day ${n}　${fmtDate(day.date)}`, esc(day.theme)) + `<div class="route-grid">${data.transport.routes.filter((r) => r.day === n).map(routeCard).join("")}</div>`;
    }).join("") +
    callout("warning", "Uber／計程車以 App 當下總價為準，確認車型可坐四人並放得下行李。");
}

/* ---------- Food ---------- */
const REGIONS = [["all", "全部"], ["naha", "那霸"], ["kouri", "古宇利島"], ["american", "美國村"], ["airport", "機場"], ["others", "其他"]];
export function food(data) {
  const group = (key, label, options) => `<div class="food-filters" role="group" aria-label="${label}">${options.map(([value, text]) => `<button type="button" class="filter-button" data-food-filter="${key}:${value}">${esc(text)}（${data.food.filter((s) => value === "all" || s[key] === value).length}）</button>`).join("")}</div>`;
  const dates = [...new Set(data.food.map((s) => s.date))].sort();
  return heading("A TASTE OF OKINAWA", "美食地圖", `${data.food.length} 間餐廳與小吃。出發前請再核對營業時間。`) +
    `<div data-callouts="food"></div>` +
    group("bucket", "依地區篩選", REGIONS) +
    `<details class="accordion"><summary>依日期、順路與否篩選</summary><div class="accordion-body">` +
    group("date", "依日期篩選", [["all", "不限日期"], ...dates.map((d) => [d, fmtDate(d)])]) +
    group("access", "依行程適配篩選", [["all", "不限"], ["fits", "順路"], ["detour", "需另外安排"]]) + `</div></details>` +
    `<p class="small" id="food-count" aria-live="polite"></p>` + dates.map((date) => foodDay(data, date)).join("");
}

function foodDay(data, date) {
  const day = data.days.find((d) => d.date === date);
  // data-index keeps pointing into data.food; on-the-way shops come first.
  const rows = data.food.map((s, n) => [s, n]).filter(([s]) => s.date === date)
    .sort(([x], [y]) => (x.access === "detour") - (y.access === "detour"));
  return `<section class="food-day" data-food-day="${esc(date)}">` +
    section(`${day ? `Day ${day.day}　` : ""}${fmtDate(date)}`, day ? esc(day.theme) : "", day ? `<button type="button" class="link-button" data-day="${day.day}">看行程</button>` : "") +
    `<div class="food-grid">${rows.map(([s, n]) => foodCard(s, n)).join("")}</div></section>`;
}

function foodCard(s, n) {
  return `<article class="food-card ${s.bucket === "kouri" ? "featured" : ""}" data-index="${n}">
    <div class="food-card-header">${foodIcon(s.icon, esc(s.category) + "插圖")}
      <div><div class="food-type">${esc(s.category)}</div><h3${ja(s.name)}>${esc(s.name)}</h3><div class="food-area">${esc(s.area)}</div>${pill(s.badge || s.fit, s.badge ? "accent" : "")}</div>
      <a class="chip" href="${esc(mapUrl(s.address))}" target="_blank" rel="noopener" aria-label="地圖：${esc(s.name)}（另開新視窗）">地圖</a></div>
    <details><summary>營業時間與店家資訊</summary><div class="food-detail-body"><p><b>營業：</b>${esc(s.hours)}</p><p><b>地址：</b>${esc(s.address)}</p>${s.phone ? `<p><b>電話：</b><a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></p>` : ""}<p>${esc(s.notes)}</p>${s.source ? `<p>${ext(s.source, "參考來源")}</p>` : ""}</div></details></article>`;
}

/* ---------- Bookings ---------- */
function bookings(data, checks) {
  const { tour, kouri } = data;
  const shop = data.places[kouri.place];
  return `<p class="small">依日期排列。訂單編號、QR code 與憑證不放在網站上，請保存在個人裝置。</p><div class="status-list">${[...data.bookings].sort((x, y) => `${x.date} ${x.time || "99"}`.localeCompare(`${y.date} ${y.time || "99"}`)).map((b) => `<article class="status-row ticket">
      <div class="ticket-stub"><b class="ticket-date">${fmtDate(b.date)}</b>${b.time ? `<span class="ticket-time">${esc(b.time)}</span>` : ""}${statusPill(b.status)}</div>
      <div class="ticket-body"><h3>${esc(b.title)}</h3><p>${esc(b.note || "")}</p>
      <div class="status-meta">${b.seats ? pill(b.seats + " 人") : ""}${b.paid ? pill("已付 " + money(b.paid.amount, b.paid.currency)) : ""}</div>
      ${b.cta ? `<div>${ext(b.cta.url, b.cta.label)}</div>` : ""}${placeActions(data, b.place)}</div></article>`).join("")}</div>` +
    section(`${fmtDate(data.days.find((d) => d.anchors)?.date ?? data.meta.start)} 巴士一日遊`) +
    callout("warning", tour.cancellation, "取消期限") +
    accordion("集合與解散地點", `<p><b>${esc(tour.title)}</b></p><p><b>集合：</b>${esc(tour.meeting)}；${tour.meeting_time} 集合，${tour.departure_time} 出發。</p><p><b>解散：</b>約 ${tour.return_time} · ${esc(tour.return_place)}</p>
      <p><b>備選集合：</b></p>${paragraphs(tour.alt_meetings.map((m) => `${m.place}（${m.meeting_time} 集合／${m.departure_time} 出發）`))}
      <p><b>備選解散：</b>${esc(tour.alt_return.time)} ${esc(tour.alt_return.place)}。${esc(tour.alt_return.note)}</p>${paragraphs(tour.notes)}`) +
    section("KOURI SHRIMP App 取餐", `${fmtInstant(kouri.order_opens)}（日本時間）起開放下單`) + callouts(data, "tickets", checks) +
    `<section class="card">${paragraphs(kouri.notes)}${accordion("下單與取餐步驟", kouri.steps.map((s, i) => `<p>${i + 1}. ${esc(s)}</p>`).join(""))}
      <p class="small" lang="ja">${esc(shop.address)} · <a href="tel:${esc(shop.phone)}">${esc(shop.phone)}</a></p>
      <div class="food-actions">${ext(kouri.info_url, "App 點餐說明")}${ext(kouri.website, "官方網站")}</div></section>`;
}

/* ---------- Budget ---------- */
const CURRENCIES = [["TWD", "新台幣"], ["JPY", "日圓"], ["USD", "美元"]];
const SEGMENTS = [["paid", "已付款"], ["on_site", "現場支付"], ["unconfirmed", "尚未確認"]];
function budgetSummary(data) {
  const rows = CURRENCIES.map(([c, name]) => {
    const list = data.expenses.filter((e) => e.currency === c);
    if (!list.length) return "";
    const total = list.reduce((sum, e) => sum + e.amount, 0);
    const part = (status) => list.filter((e) => e.status === status).reduce((sum, e) => sum + e.amount, 0);
    const parts = SEGMENTS.map(([status, label]) => ({ status, label, value: part(status) })).filter((x) => x.value > 0);
    return `<div class="sum-row"><div class="sum-head"><b>${c}</b><span>${name}</span></div>
      <div class="sum-total">${money(total, c)}<small>每人 ${money(total / data.meta.travelers, c)}</small></div>
      <div class="sum-bar" role="img" aria-label="${parts.map((x) => `${x.label} ${money(x.value, c)}`).join("，")}">${parts.map((x) => `<i class="${x.status}" style="width:${(x.value / total) * 100}%"></i>`).join("")}</div>
      <div class="sum-legend">${parts.map((x) => `<span><i class="${x.status}" aria-hidden="true"></i>${x.label} ${money(x.value, c)}</span>`).join("")}</div></div>`;
  }).join("");
  return `<section class="card budget-summary"><div class="card-kicker">AT A GLANCE</div><div class="card-title">旅費摘要</div>${rows}<p class="micro">不同幣別不換算、不混加；${data.meta.travelers} 人平分。</p></section>`;
}
export function budget(data) {
  const groups = CURRENCIES.map(([c, name]) => {
    const rows = data.expenses.filter((e) => e.currency === c);
    if (!rows.length) return "";
    const total = rows.reduce((sum, e) => sum + e.amount, 0);
    return `<section class="currency-section"><div class="currency-heading"><h2>${c}</h2><span class="small">${name} · 不換算、不混加</span></div>
      ${rows.map((e) => `<div class="expense-row"><div>${pill(e.category)}<b>${esc(e.title)}</b><small>${PAYMENT[e.status]}${e.note ? " · " + esc(e.note) : ""}</small></div><div class="expense-amount">${money(e.amount, c)}</div></div>`).join("")}
      <div class="expense-total"><div><b>小計</b><small>${data.meta.travelers} 人平分，每人 ${money(total / data.meta.travelers, c)}</small></div><div class="expense-amount">${money(total, c)}</div></div></section>`;
  }).join("");
  return heading("TRIP EXPENSES", "旅費管理", "依原幣別分開列示。") + budgetSummary(data) + groups + callout("info", "交通費尚未計入，參考值見「交通資訊」。");
}

/* ---------- Shared: priorities and emergency contacts ---------- */
export function emergency(data, mine) {
  const row = (c, extra = "") => `<div class="source-row"><div><b>${esc(c.label)}</b><br><small>${esc(c.note || "")}</small></div><div class="deadline-actions"><a class="soft-button" href="tel:${esc(c.tel)}">${esc(c.tel)}</a>${extra}</div></div>`;
  return `<div class="source-list">${data.emergency.map((c) => row(c)).join("")}${mine.map((c, i) => row({ ...c, note: "只存在這支手機" }, `<button type="button" class="link-button" data-remove-contact="${i}">刪除</button>`)).join("")}</div>
    <form class="contact-form" data-contact-form><input name="label" required maxlength="20" placeholder="稱呼（如：保險專線）" aria-label="稱呼"><input name="tel" required type="tel" pattern="[0-9+\\- ]{3,20}" placeholder="電話" aria-label="電話"><button class="soft-button">新增</button></form>
    <p class="micro">自行新增的聯絡人只存在本機瀏覽器，不會上傳。</p>`;
}

function checklist(data, checks, now) {
  const done = data.todo.filter((t) => isDone(t, checks)).length;
  const order = { high: 0, medium: 1, low: 2 };
  const row = (id, checked, title, sub, flag = "") => `<label class="task-item ${checked ? "done" : ""}"><input type="checkbox" data-task="${esc(id)}" ${checked ? "checked" : ""}><span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${flag}</label>`;
  const group = (title, rows) => (rows.length ? `<div class="task-group-title">${title}</div><div class="task-list">${rows.join("")}</div>` : "");
  const when = (t) => (isDone(t, checks) ? "已完成" : !t.due || japanDate(new Date(t.due)) < data.meta.start ? "出發前" : japanDate(new Date(t.due)) <= data.meta.end ? "旅途中" : "回國後");
  const sorted = [...data.todo].sort((a, b) => order[a.priority] - order[b.priority]);
  const tasks = (name) => sorted.filter((t) => when(t) === name).map((t) => {
    const done = isDone(t, checks);
    const overdue = !done && t.due && !t.opens && new Date(t.due) <= now;
    return row(t.id, done, t.task, done ? "已完成" : t.due ? fmtInstant(t.due) + (t.due_label ? " " + t.due_label : " 前") : "", overdue ? pill("已逾期", "pending") : !done && t.priority === "high" ? pill("優先", "pending") : "");
  });
  return `<p class="small">${done} 項完成，尚餘 ${data.todo.length - done} 項。勾選狀態只保存在這支手機與瀏覽器。</p>
    <div class="progress-track"><div class="progress-fill" style="width:${(done / data.todo.length) * 100}%"></div></div>
    <p><button type="button" class="soft-button" data-share>分享完成進度</button></p>` +
    group("出發前", tasks("出發前")) + group("旅途中", tasks("旅途中")) + group("回國後", tasks("回國後")) +
    group("打包清單", data.packing.map((p) => row("pack:" + p.id, checks["pack:" + p.id] === true, p.text))) +
    group("已完成", tasks("已完成"));
}

function spots(data, checks) {
  const got = (s) => checks["spot:" + s.id] === true;
  const done = data.spots.filter(got).length, total = data.spots.length;
  const book = `<section class="stamp-book" aria-label="集章本"><div class="stamp-book-head"><div><div class="card-kicker">STAMP BOOK</div><h2>吉伊卡哇集章本</h2></div><b class="stamp-count" aria-label="已蓋 ${done}，共 ${total}">${done}<small>／${total}</small></b></div>
    <ol class="stamp-row">${data.spots.map((s, n) => `<li class="stamp-slot ${got(s) ? "got" : ""}"><span class="stamp-ring">${stampIcon(s.icon, esc(s.title))}</span><small>${n + 1}</small></li>`).join("")}</ol>
    <p class="small">${done === total ? "全部集滿了，這趟吉伊卡哇踩點完成！" : `還差 ${total - done} 個。逛完勾「蓋章」，章就會變彩色。`}營業資訊是網路查到的，出發前再核對一次。</p></section>`;
  return book + `<div class="status-list">${data.spots.map((s, n) => `<article class="status-row spot ${got(s) ? "done" : ""}"><div>
      <div class="spot-head"><span class="spot-no" aria-hidden="true">${n + 1}</span><h3>${esc(s.title)}</h3></div><div class="status-meta">${pill(fmtDate(s.date))}${pill(s.when)}</div>
      <p class="small" lang="ja">${esc(s.ja)}</p><p><b>位置：</b>${esc(s.where)}</p><p><b>營業：</b>${esc(s.hours)}</p><p>${esc(s.note)}</p>
      <div class="food-actions">${ext(mapUrl(s.query), "地圖")}${s.sources.map((x) => ext(x.url, x.label)).join("")}</div>
      <label class="spot-check"><input type="checkbox" data-task="spot:${esc(s.id)}" ${got(s) ? "checked" : ""}> 蓋章（去過了）</label></div></article>`).join("")}</div>`;
}

/* ---------- Discount coupons (text only: the barcodes stay on the source page) ---------- */
function couponCard(c, checks) {
  const used = checks["coupon:" + c.id] === true;
  const proofShort = c.proof.split(/[（＋：]/)[0];
  const list = (arr) => (arr.length ? `<ul class="coupon-list">${arr.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
  return `<details class="coupon ${used ? "used" : ""}"><summary><span class="coupon-name">${esc(c.name)}${used ? " ・已用" : ""}</span><span class="coupon-offer">${esc(c.offer)}</span>
    <span class="status-meta">${pill(c.category)}${pill("憑證：" + proofShort, "ocean")}</span></summary>
    <div class="coupon-body"><p><b>結帳出示：</b>${esc(c.proof)}</p>${c.tiers.length ? `<p><b>折扣額度</b></p>${list(c.tiers)}` : ""}
    <p><b>適用店鋪：</b>${esc(c.where)}</p><p><b>使用條件</b></p>${list(c.conditions)}<p><b>有效期限：</b>${esc(c.valid)}</p>${c.note ? `<p class="small">${esc(c.note)}</p>` : ""}
    <label class="spot-check"><input type="checkbox" data-task="coupon:${esc(c.id)}" ${used ? "checked" : ""}> 用過了</label></div></details>`;
}

function coupons(data, checks) {
  const { source, items } = data.coupons;
  const by = (g) => items.filter((c) => c.group === g);
  const cards = (g) => `<div class="coupon-grid">${by(g).map((c) => couponCard(c, checks)).join("")}</div>`;
  return `<section class="card coupon-how"><div class="card-title">結帳前這樣做</div>
    <ol class="coupon-list"><li>先對店員說「Tax free」，出示護照與券。</li><li>一次只出示金額對得上的那一張；結帳完才出示通常不給折。</li><li>條碼和 QR Code 請從原優惠券頁面或手機相簿截圖開啟，本站只整理文字。</li></ol>
    <p class="small">資料整理自${esc(source.label)}，${fmtDate(source.asOf)}的內容；折扣、店鋪與期限以店家為準。</p><p>${ext(source.url, "開啟原優惠券頁面")}</p></section>` +
    section("沖繩可用", `確定沖繩有分店，或行程已排入（${by("naha").length} 張）`) + cards("naha") +
    (by("check").length ? section("沖繩分店要先確認", `原頁面沒寫沖繩有沒有分店，出發前在地圖查店名（${by("check").length} 張）`) + cards("check") : "");
}

/* ---------- Tickets and checklist ---------- */
export function tickets(data, checks, tab, now) {
  const left = data.todo.filter((t) => !isDone(t, checks)).length;
  const button = (id, label) => `<button type="button" class="filter-button ${tab === id ? "active" : ""}" aria-pressed="${tab === id}" data-tab="${id}">${label}</button>`;
  return heading("TICKETS & TO-DO", "票券與待辦", "現場要出示的預約，以及還沒完成的事。") +
    `<div class="food-filters" role="group" aria-label="切換票券、待辦、踩點或折扣券">${button("bookings", "預約票券")}${button("todo", `待辦清單（${left}）`)}${button("spots", "吉伊卡哇踩點")}${button("coupons", "折扣券")}</div>` +
    (tab === "todo" ? checklist(data, checks, now) : tab === "spots" ? spots(data, checks) : tab === "coupons" ? coupons(data, checks) : bookings(data, checks));
}

/* ---------- Preparation ---------- */
export function preparation(data) {
  return heading("BEFORE YOU GO", "行前準備", "天氣衣物、入境、付款、網路與緊急聯絡。") +
    section("旅行準備資訊") + accordion("衣物與天氣", paragraphs(data.prep.clothing)) +
    data.prep.sections.map((s) => accordion(s.title, paragraphs(s.items))).join("") +
    section("緊急聯絡") + `<section class="card" data-emergency></section>` +
    accordion("資料說明", paragraphs(["✓ 代表已確認或已訂；! 代表還要確認；~ 是估算值。", "營業時間、班次與車資可能變動，出發前再核對。", `資料更新日：${data.meta.updated}`])) +
    accordion("資料來源", `<div class="source-list">${data.links.map((l) => `<div class="source-row"><span>${esc(l.label)}</span>${ext(l.url, "開啟")}</div>`).join("")}</div>`);
}
