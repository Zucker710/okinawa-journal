// Page templates. Every dynamic value goes through esc().
import { STATUS, PAYMENT, esc, money, fmtDate, fmtInstant, tripPhase, nowNext, untilStart, japanDate, isDone, timeLeft, mapUrl, routeUrl } from "./lib.js";

const pill = (text, kind = "") => `<span class="pill ${kind}">${esc(text)}</span>`;
const statusPill = (s) => (s ? pill(...STATUS[s]) : "");
const ext = (url, label) => `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const heading = (en, title, desc) => `<div class="page-heading"><div><div class="en-title">${en}</div><h1>${title}</h1><p>${desc}</p></div></div>`;
const section = (title, desc = "", aside = "") => `<div class="section-head"><div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ""}</div>${aside}</div>`;
const accordion = (title, body) => `<details class="accordion"><summary>${esc(title)}</summary><div class="accordion-body">${body}</div></details>`;
const CALLOUT = { info: "提醒", warning: "注意", critical: "重要" };
const callout = (level, text, title = CALLOUT[level]) => `<div class="inline-note ${level}"><b>${esc(title)}</b>${esc(text)}</div>`;
const paragraphs = (list) => list.map((x) => `<p>• ${esc(x)}</p>`).join("");

function placeActions(data, id) {
  const p = data.places[id];
  if (!p || p.area) return "";
  return `<div class="food-actions">${ext(mapUrl(p.query), "Google Maps")}<button type="button" class="link-button" data-driver="${esc(id)}">給司機看</button></div>`;
}

/* ---------- Home ---------- */
export function home(data) {
  const { outbound, return: back, airline } = data.flights;
  const hotel = data.places[data.hotel.place];
  const flight = (f, label) => `<div class="small">${label} · ${fmtDate(f.date)} · ${esc(f.flight_number)}</div>
    <div class="flight-row"><div><div class="airport-code">${f.from}</div></div>
    <div class="flight-middle"><span>${f.departure_local} → ${f.arrival_local}</span><div class="flight-line"></div><small class="micro">${esc(f.aircraft)} · ${esc(f.cabin_class)}</small></div>
    <div style="text-align:right"><div class="airport-code">${f.to}</div></div></div>`;
  return heading("THE JOURNEY AT A GLANCE", "沖繩四日・海島旅行手冊", "四人同行｜2026 年 12 月 15–18 日｜不自駕") +
    `<div id="home-live"></div>
    <section class="hero" aria-label="沖繩旅行封面"><div class="hero-copy"><div class="eyebrow">OKINAWA · JAPAN · 2026</div>
      <h2>把海風，<br>留進四日旅程。</h2><p class="hero-desc">從那霸街巷到古宇利藍海。行程、交通、餐廳與預約，集中在這本隨身手冊。</p>
      <div class="hero-meta"><span>12.15 — 12.18</span><span>4 DAYS / 3 NIGHTS</span><span>4 TRAVELERS</span></div></div>
      <div class="hero-visual"><div class="sea-caption">RYUKYU ISLANDS · 2026</div></div></section>` +
    section("天氣預報", "那霸") + `<section class="card" data-weather></section>` +
    section("航班與住宿") +
    `<div class="grid"><section class="card span-7"><div class="card-title">✈ ${esc(airline)}</div>${flight(outbound, "去程")}<div class="rule"></div>${flight(back, "回程")}<p class="micro">起降時間均為當地時間。</p></section>
      <section class="card span-5"><div class="card-kicker">ACCOMMODATION</div><div class="hotel-name">${esc(hotel.name)}</div>
      <p class="small">${fmtDate(data.hotel.check_in)} 入住至 ${fmtDate(data.hotel.check_out)} 退房 · ${esc(data.hotel.station_walk)}</p>
      <p class="small" lang="ja">${esc(hotel.address)}</p>${placeActions(data, data.hotel.place)}</section></div>` +
    section("四日行程速覽") +
    `<div class="overview-days">${data.days.map((d) => `<article class="day-preview"><button type="button" data-day="${d.day}"><span class="day-no">DAY 0${d.day}</span><div class="day-date">${fmtDate(d.date)}</div><b>${esc(d.theme)}</b></button></article>`).join("")}</div>`;
}

/** The part of the home page that changes with time and checklist state. */
export function homeLive(data, checks, now) {
  const phase = tripPhase(data.meta, now);
  let today = "";
  if (phase.phase === "before") {
    today = `<div class="card-kicker">COUNTDOWN</div><div class="card-title">距離出發還有 ${phase.days} 天</div><p class="small">${esc(data.days[0].theme)} · ${fmtDate(data.meta.start)}</p>`;
  } else if (phase.phase === "during") {
    const day = data.days.find((d) => d.date === phase.today);
    const { current, previous, between, next } = nowNext(day, now);
    const block = (label, item) => item ? `<div class="now-block"><div class="card-kicker">${label} · ${esc(item.time)}${label === "下一站" ? " · " + untilStart(day, item, now) : ""}</div><h3>${esc(item.title)}</h3>${item.note ? `<p class="small">${esc(item.note)}</p>` : ""}${statusPill(item.status)}${placeActions(data, item.place)}</div>` : "";
    today = `<div class="card-title">TODAY · DAY 0${day.day} ${esc(day.theme)}</div><div class="now-grid">${block("現在", current) || block("上一項", previous)}${block("下一站", next)}</div>` +
      (between.length ? `<p class="small"><b>期間行程（時間未定）：</b>${between.map((i) => esc(i.title)).join(" → ")}</p>` : "") +
      (!next ? `<p class="small">今天沒有其他固定時間的行程。</p>` : "") +
      `<button type="button" class="soft-button" data-day="${day.day}">看完整時間軸</button>`;
  } else {
    today = `<div class="card-title">旅程已結束</div><p class="small">歡迎回家。可到「旅費管理」整理支出。</p>`;
  }

  const dated = [
    ...data.deadlines.map((d) => ({ at: d.at, title: d.title, note: d.note, url: d.url, label: "詳情" })),
    ...data.todo.filter((t) => t.due && !isDone(t, checks)).map((t) => ({ at: t.due, title: t.task, note: t.due_label || "建議完成時間", url: t.cta?.url, label: t.cta?.label, task: t.id })),
  ]
    // Overdue tasks stay visible before departure; during the trip they drop off after a day.
    .filter((d) => phase.phase !== "after" && (new Date(d.at) > now || (d.task && (phase.phase === "before" || now - new Date(d.at) < 86400e3)))).sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, 5);

  return `<section class="card today-card">${today}</section>` + (dated.length ? section("接下來的期限", "日本時間") +
    `<div class="action-list">${dated.map((d) => `<div class="deadline-row"><div><b>${esc(d.title)}</b><small>${fmtInstant(d.at)} · ${esc(d.note || "")}</small></div>
      <div class="deadline-actions">${pill(timeLeft(d.at, now), new Date(d.at) - now < 72 * 3600e3 ? "accent" : "estimate")}${d.url ? ext(d.url, d.label || "開啟") : ""}${d.task ? `<button type="button" class="link-button" data-done="${esc(d.task)}">標記完成</button>` : ""}</div></div>`).join("")}</div>` : "");
}

export function weather(data, forecast) {
  const { start, end } = data.meta;
  const rows = (forecast?.days || []).filter((d) => d.date >= start && d.date <= end);
  const body = rows.length
    ? `<div class="overview-days">${rows.map((d) => `<div class="day-preview"><span class="day-no">${fmtDate(d.date)}</span><div class="day-date">${Math.round(d.max)}° / ${Math.round(d.min)}°</div><p>${esc(d.text)} · 降雨機率 ${d.rain ?? "—"}%</p></div>`).join("")}</div>
       <p class="micro">${rows.length < data.days.length ? "預報尚未涵蓋全部旅程日。" : ""}更新於 ${fmtInstant(forecast.fetched)}（日本時間）· 資料來源 ${ext("https://open-meteo.com/", "Open-Meteo")}</p>`
    : `<p class="small">目前沒有旅程日期的預報（約出發前兩週內才會涵蓋，且需要連線）。</p>`;
  return body + `<p class="micro">${esc(data.weather.normal)}</p>`;
}

/* ---------- Itinerary ---------- */
export function itinerary(data, number, now) {
  const day = data.days.find((d) => d.day === number) || data.days[0];
  const upcoming = day.date === japanDate(now) ? nowNext(day, now).next : null;
  const timeline = day.items.map((i) => `<article class="timeline-item ${i.kind === "transport" ? "transport" : i.important ? "important" : ""}${i === upcoming ? " next" : ""}">
    <div class="timeline-time">${esc(i.time)}</div><div class="timeline-rail"><i class="timeline-dot"></i></div>
    <div class="timeline-copy"><h3>${esc(i.title)}</h3>
    <div class="location-line">${esc(data.places[i.place]?.name || "")}${i.fee ? " · " + esc(i.fee) : ""} ${statusPill(i.status)}${i === upcoming ? pill("下一站", "ocean") : ""}</div>
    ${i.note ? `<p>${esc(i.note)}</p>` : ""}${i.detail ? `<details><summary>展開重要提醒</summary><p>${esc(i.detail)}</p></details>` : ""}
    ${placeActions(data, i.place)}</div></article>`).join("");
  return heading("FOUR DAYS IN OKINAWA", "四日行程", "切換日期查看活動、移動與重要提醒。") +
    `<div class="day-switcher">${data.days.map((d) => `<button type="button" class="day-switch ${d === day ? "active" : ""}" aria-pressed="${d === day}" data-day="${d.day}">DAY 0${d.day}<small>${fmtDate(d.date)}</small></button>`).join("")}</div>
    <div class="timeline-shell"><div class="timeline-heading"><div><div class="eyebrow">DAY 0${day.day} · ${fmtDate(day.date)}</div><h2>${esc(day.theme)}</h2></div>${pill(day.badge, "ocean")}</div>
    <div class="timeline-list">${timeline}</div>
    <div class="day-notes">${day.notes.map((n) => callout("info", n)).join("")}</div></div>`;
}

/* ---------- Transport ---------- */
export function transport(data) {
  return heading("GETTING AROUND", "交通資訊", "四人同行、不自駕。費用僅供參考，不是固定車資。") +
    `<section class="card">${paragraphs(data.transport.principles)}</section>` + section("已整理的路線") +
    `<div class="route-grid">${data.transport.routes.map((r) => `<article class="route-card"><div class="card-kicker">${esc(r.mode)}</div>
      <div class="route-pair"><div class="route-point"><small>FROM</small><b>${esc(r.origin)}</b></div><div class="route-arrow">→</div><div class="route-point"><small>TO</small><b>${esc(r.destination)}</b></div></div>
      <div class="route-meta">${r.time ? `<div><span>預估時間</span><b>${esc(r.time)}</b></div>` : ""}${r.fare ? `<div><span>費用參考</span><b>${esc(r.fare)}</b></div>` : ""}</div>
      <p>${esc(r.status)}。${esc(r.note)}</p><p><b>備選：</b>${esc(r.alternative)}</p>${ext(routeUrl(r.origin, r.destination), "Google Maps 路線")}</article>`).join("")}</div>
    ${callout("warning", "Uber／計程車以 App 當下總價為準，確認車型可坐四人並放得下行李。")}`;
}

/* ---------- Food ---------- */
const FILTERS = [["all", "全部"], ["naha", "那霸"], ["kouri", "古宇利島"], ["american", "美國村"], ["airport", "機場"], ["others", "其他"]];
export function food(data) {
  return heading("A TASTE OF OKINAWA", "美食地圖", `依區域篩選 ${data.food.length} 間餐廳與小吃。出發前請再核對營業時間。`) +
    `<div class="food-filters" role="group" aria-label="依地區篩選">${FILTERS.map(([k, l]) => `<button type="button" class="filter-button" data-food-filter="${k}">${k === "all" ? `全部 ${data.food.length} 間` : l}</button>`).join("")}</div>
    <div class="food-grid">${data.food.map((s) => `<article class="food-card ${s.bucket === "kouri" ? "featured" : ""}" data-bucket="${s.bucket}">
      <div class="food-card-header"><div><div class="food-type">${esc(s.category)}</div><h3>${esc(s.name)}</h3><div class="food-area">${esc(s.area)}</div></div>${pill(s.badge || s.fit, s.badge ? "accent" : "")}</div>
      <details><summary>店址、營業時間與備註</summary><div class="food-detail-body"><p><b>地址：</b>${esc(s.address)}</p><p><b>營業時間：</b>${esc(s.hours)}</p>${s.phone ? `<p><b>電話：</b><a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></p>` : ""}<p>${esc(s.notes)}</p></div></details>
      <div class="food-actions">${ext(mapUrl(s.address), "Google Maps")}${s.source ? ext(s.source, "參考來源") : ""}</div></article>`).join("")}</div>`;
}

/* ---------- Bookings ---------- */
function bookings(data) {
  const { tour, kouri } = data;
  const shop = data.places[kouri.place];
  return `<p class="small">訂單編號與 QR code 不放在網站上，請保存在個人裝置。</p><div class="status-list">${data.bookings.map((b) => `<article class="status-row"><div><h3>${esc(b.title)}</h3><p>${esc(b.note || "")}</p>
      <div class="status-meta">${pill(fmtDate(b.date))}${b.time ? pill(b.time) : ""}${b.seats ? pill(b.seats + " 人") : ""}${b.paid ? pill("已付 " + money(b.paid.amount, b.paid.currency)) : ""}</div>
      ${placeActions(data, b.place)}</div>${statusPill(b.status)}</article>`).join("")}</div>` +
    section("12/17 巴士一日遊") +
    callout("critical", tour.cancellation, "取消期限") +
    accordion("集合與解散地點", `<p><b>${esc(tour.title)}</b></p><p><b>集合：</b>${esc(tour.meeting)}；${tour.meeting_time} 集合，${tour.departure_time} 出發。</p><p><b>解散：</b>約 ${tour.return_time} · ${esc(tour.return_place)}</p>
      <p><b>備選集合：</b></p>${paragraphs(tour.alt_meetings.map((m) => `${m.place}（${m.meeting_time} 集合／${m.departure_time} 出發）`))}
      <p><b>備選解散：</b>${esc(tour.alt_return.time)} ${esc(tour.alt_return.place)}。${esc(tour.alt_return.note)}</p>${paragraphs(tour.notes)}`) +
    section("KOURI SHRIMP App 取餐", `${fmtInstant(kouri.order_opens)}（日本時間）起開放下單`) +
    `<section class="card">${paragraphs(kouri.notes)}${accordion("下單與取餐步驟", kouri.steps.map((s, i) => `<p>${i + 1}. ${esc(s)}</p>`).join(""))}
      <p class="small" lang="ja">${esc(shop.address)} · <a href="tel:${esc(shop.phone)}">${esc(shop.phone)}</a></p>
      <div class="food-actions">${ext(kouri.info_url, "App 點餐說明")}${ext(kouri.website, "官方網站")}</div></section>`;
}

/* ---------- Budget ---------- */
export function budget(data) {
  const groups = [["TWD", "新台幣"], ["JPY", "日圓"], ["USD", "美元"]].map(([c, name]) => {
    const rows = data.expenses.filter((e) => e.currency === c);
    return `<section class="currency-section"><div class="currency-heading"><h3>${c}</h3><span class="small">${name} · 不換算、不混加</span></div>
      ${rows.map((e) => `<div class="expense-row"><div>${pill(e.category)}<b>${esc(e.title)}</b><small>${PAYMENT[e.status]}${e.note ? " · " + esc(e.note) : ""}</small></div><div class="expense-amount">${money(e.amount, c)}</div></div>`).join("")}</section>`;
  }).join("");
  return heading("TRIP EXPENSES", "旅費管理", "依原幣別分開列示。") + groups + callout("info", "交通費尚未計入，參考值見「交通資訊」。");
}

/* ---------- Shared: priorities and emergency contacts ---------- */
const PRIORITY = { high: "優先處理", medium: "一般確認", low: "低優先級" };
export function emergency(data, mine) {
  const row = (c, extra = "") => `<div class="source-row"><div><b>${esc(c.label)}</b><br><small>${esc(c.note || "")}</small></div><div class="deadline-actions"><a class="soft-button" href="tel:${esc(c.tel)}">${esc(c.tel)}</a>${extra}</div></div>`;
  return `<div class="source-list">${data.emergency.map((c) => row(c)).join("")}${mine.map((c, i) => row({ ...c, note: "只存在這支手機" }, `<button type="button" class="link-button" data-remove-contact="${i}">刪除</button>`)).join("")}</div>
    <form class="contact-form" data-contact-form><input name="label" required maxlength="20" placeholder="稱呼（如：保險專線）" aria-label="稱呼"><input name="tel" required type="tel" pattern="[0-9+\\- ]{3,20}" placeholder="電話" aria-label="電話"><button class="soft-button">新增</button></form>
    <p class="micro">自行新增的聯絡人只存在本機瀏覽器，不會上傳。</p>`;
}

function checklist(data, checks) {
  const done = data.todo.filter((t) => isDone(t, checks)).length;
  const order = { high: 0, medium: 1, low: 2 };
  const tasks = [...data.todo].sort((a, b) => isDone(a, checks) - isDone(b, checks) || order[a.priority] - order[b.priority]);
  return `<p class="small">${done} 項完成，尚餘 ${data.todo.length - done} 項。勾選狀態只保存在這支手機與瀏覽器。</p>
    <div class="progress-track"><div class="progress-fill" style="width:${(done / data.todo.length) * 100}%"></div></div>
    <div class="task-list">${tasks.map((t) => { const d = isDone(t, checks); return `<label class="task-item ${d ? "done" : ""}"><input type="checkbox" data-task="${esc(t.id)}" ${d ? "checked" : ""}><span><b>${esc(t.task)}</b><small>${PRIORITY[t.priority]}${t.due && !d ? " · " + fmtInstant(t.due) : ""}</small></span>${pill(d ? "已完成" : "待完成", d ? "done" : "pending")}</label>`; }).join("")}</div>`;
}

/* ---------- Tickets and checklist ---------- */
export function tickets(data, checks, tab) {
  const left = data.todo.filter((t) => !isDone(t, checks)).length;
  const button = (id, label) => `<button type="button" class="filter-button ${tab === id ? "active" : ""}" aria-pressed="${tab === id}" data-tab="${id}">${label}</button>`;
  return heading("TICKETS & TO-DO", "票券與待辦", "現場要出示的預約，以及還沒完成的事。") +
    `<div class="food-filters" role="group" aria-label="切換票券或待辦">${button("bookings", "預約票券")}${button("todo", `待辦清單（${left}）`)}</div>` +
    (tab === "todo" ? checklist(data, checks) : bookings(data));
}

/* ---------- Preparation ---------- */
export function preparation(data) {
  return heading("BEFORE YOU GO", "行前準備", "天氣衣物、入境、付款、網路與緊急聯絡。") +
    section("旅行準備資訊") + accordion("衣物與天氣", paragraphs(data.prep.clothing)) +
    data.prep.sections.map((s) => accordion(s.title, paragraphs(s.items))).join("") +
    section("緊急聯絡") + `<section class="card" data-emergency></section>` +
    accordion("資料來源", `<div class="source-list">${data.links.map((l) => `<div class="source-row"><span>${esc(l.label)}</span>${ext(l.url, "開啟")}</div>`).join("")}</div>`);
}
