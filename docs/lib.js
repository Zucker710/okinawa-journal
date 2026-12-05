// Pure helpers: no DOM access, so they can be unit tested with `node --test`.
export const STATUS = {
  booked: ["已預約／已訂購", "done", "✓"],
  confirmed: ["已確認", "done", "✓"],
  planned: ["行程規劃", "estimate", "·"],
  optional: ["彈性安排", "estimate", "·"],
  pending: ["待確認", "pending", "!"],
  estimate: ["估算", "estimate", "~"],
};
export const PAYMENT = { paid: "已付款", unconfirmed: "付款狀態未重新確認", on_site: "現場支付" };

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const money = (amount, currency) =>
  ({ TWD: "NT$", JPY: "¥", USD: "US$" })[currency] + Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 });

export function fmtDate(date) {
  const [y, m, d] = date.split("-").map(Number);
  return `${m}/${d}（${"日一二三四五六"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）`;
}

/** Calendar date (YYYY-MM-DD) in Japan, whatever the phone's timezone is. */
export const japanDate = (now) => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

export function fmtInstant(iso) {
  const d = new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString();
  return `${fmtDate(d.slice(0, 10))} ${d.slice(11, 16)}`;
}

export function tripPhase(meta, now) {
  const today = japanDate(now);
  if (today < meta.start) return { phase: "before", days: Math.round((Date.parse(meta.start) - Date.parse(today)) / 86400e3) };
  if (today > meta.end) return { phase: "after" };
  return { phase: "during", today };
}

const at = (date, clock, tz) => new Date(`${date}T${clock}:00${tz || "+09:00"}`);

/**
 * What is happening and what comes next on one day. Items without a clock time
 * are never given an invented one: they are listed as "in between".
 */
export function nowNext(day, now) {
  const timed = day.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.start)
    .map((x) => ({ ...x, start: at(day.date, x.item.start, x.item.tz), end: x.item.end ? at(day.date, x.item.end, x.item.tz) : null }));
  const started = timed.filter((x) => x.start <= now).pop() || null;
  const next = timed.find((x) => x.start > now) || null;
  const finished = started?.end && now >= started.end;
  const from = started ? started.index + 1 : 0;
  const to = next ? next.index : day.items.length;
  return {
    current: started && !finished ? started.item : null,
    previous: finished ? started.item : null,
    between: day.items.slice(from, to).filter((i) => !i.start),
    next: next ? next.item : null,
  };
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const cleanChecks = (v) => (isObject(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "boolean")) : {});
export const cleanContacts = (v) => (Array.isArray(v) ? v.filter((c) => typeof c?.label === "string" && typeof c?.tel === "string") : []);
export const cleanForecast = (v) => (Array.isArray(v?.days) && typeof v.fetched === "string" && !Number.isNaN(Date.parse(v.fetched)) ? v : null);

export function untilStart(day, item, now) {
  const minutes = Math.max(1, Math.ceil((at(day.date, item.start, item.tz) - now) / 60e3));
  return minutes < 60 ? `還有 ${minutes} 分鐘` : `還有 ${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分`;
}

export const isDone = (task, checks) => checks[task.id] ?? task.done;

/** `opens` marks a moment something becomes available (not a due date). */
export function timeLeft(iso, now, opens = false) {
  const ms = new Date(iso) - now;
  if (ms <= 0) return opens ? "現在可以下單" : "已逾期";
  const hours = Math.floor(ms / 3600e3);
  const span = hours < 48 ? `${Math.max(1, hours)} 小時` : `${Math.floor(hours / 24)} 天`;
  return opens ? `${span}後開放` : `剩 ${span}`;
}

/* ---------- Tour day: stops have a length of stay but no clock time ---------- */
export function tourInfo(day, now) {
  const stops = day.items.filter((i) => i.stay);
  if (!stops.length) return null;
  const first = day.items.indexOf(stops[0]), last = day.items.indexOf(stops.at(-1));
  const startItem = day.items.slice(0, first).filter((i) => i.start).pop();
  const endItem = day.items.slice(last + 1).find((i) => i.start);
  // The coach may run late, so the tour stays "on" for 90 minutes after the planned return.
  const active = now >= at(day.date, startItem.start) && now < new Date(at(day.date, endItem.start).getTime() + 90 * 60e3);
  return { stops, startItem, endItem, active };
}

export function cleanTour(v, date, count) {
  const ok = v?.date === date && Number.isInteger(v.stop) && v.stop >= 0 && v.stop <= count;
  return ok ? { date, stop: v.stop, arrived: v.arrived === true && v.stop < count, back: Number.isFinite(v.back) ? v.back : null }
    : { date, stop: 0, arrived: false, back: null };
}

export function tourStep(state, action, now, stops) {
  if (action === "arrive") return { ...state, arrived: true, back: now.getTime() + stops[state.stop].stay * 60e3 };
  if (action === "leave") return { ...state, stop: Math.min(state.stop + 1, stops.length), arrived: false, back: null };
  if (state.arrived) return { ...state, arrived: false, back: null };
  return state.stop ? { ...state, stop: state.stop - 1, arrived: true, back: null } : state;
}

export const japanClock = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
export const japanInstant = (date, clock) => at(date, clock).getTime();

export const mapUrl = (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
export const routeUrl = (a, b) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a)}&destination=${encodeURIComponent(b)}`;

/** One Google Maps route through the day's places (the URL format allows about 9 waypoints). */
export function dayRoute(stops) {
  if (stops.length < 3) return null;
  const via = stops.slice(1, -1).slice(0, 9).map(encodeURIComponent).join("%7C");
  return `${routeUrl(stops[0], stops.at(-1))}&waypoints=${via}`;
}

export function foodMatches(shop, filter) {
  return Object.entries(filter).every(([key, value]) => value === "all" || shop[key] === value);
}
