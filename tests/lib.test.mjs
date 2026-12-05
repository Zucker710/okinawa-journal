import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nowNext, tripPhase, esc, fmtDate, timeLeft, cleanChecks, cleanContacts, cleanForecast, tourInfo, cleanTour, tourStep } from "../docs/lib.js";

const data = JSON.parse(readFileSync(new URL("../docs/data/trip.json", import.meta.url)));
const at = (s) => new Date(s);

test("phase follows the Japan calendar, not the phone's timezone", () => {
  assert.deepEqual(tripPhase(data.meta, at("2026-12-14T22:00:00+08:00")), { phase: "before", days: 1 });
  assert.equal(tripPhase(data.meta, at("2026-12-14T23:30:00+08:00")).phase, "during");
  assert.equal(tripPhase(data.meta, at("2026-12-19T00:30:00+09:00")).phase, "after");
});

test("Taiwan departure time is read as UTC+8", () => {
  assert.equal(nowNext(data.days[0], at("2026-12-15T18:00:00+09:00")).current, null);
  assert.match(nowNext(data.days[0], at("2026-12-15T18:40:00+09:00")).current.title, /起飛/);
});

test("untimed tour stops are listed between timed items", () => {
  const r = nowNext(data.days[2], at("2026-12-17T13:00:00+09:00"));
  assert.match(r.current.title, /出發/);
  assert.equal(r.between.length, 5);
  assert.equal(r.next.start, "19:25");
});

test("a finished item is reported as previous", () => {
  const r = nowNext(data.days[1], at("2026-12-16T09:30:00+09:00"));
  assert.equal(r.current, null);
  assert.equal(r.previous.title, "波上宮");
  assert.equal(r.next.title, "牧志公設市場");
});

test("formatting helpers", () => {
  assert.equal(fmtDate("2026-12-15"), "12/15（二）");
  assert.equal(esc('<a "x">'), "&lt;a &quot;x&quot;&gt;");
  assert.equal(timeLeft("2026-12-12T00:00:00+09:00", at("2026-12-05T00:00:00+09:00")), "剩 7 天");
});

test("damaged saved values are dropped", () => {
  assert.deepEqual(cleanChecks("oops"), {});
  assert.deepEqual(cleanChecks({ a: true, b: "yes" }), { a: true });
  assert.deepEqual(cleanContacts([null, { label: "a", tel: "1" }, { label: 2 }]), [{ label: "a", tel: "1" }]);
  assert.equal(cleanForecast({ days: [] }), null);
});

test("tour day: stops advance by hand and can be undone", () => {
  const now = at("2026-12-17T11:00:00+09:00");
  const tour = tourInfo(data.days[2], now);
  assert.equal(tour.active, true);
  assert.equal(tour.stops.length, 5);
  assert.equal(tourInfo(data.days[2], at("2026-12-17T08:00:00+09:00")).active, false);
  let s = cleanTour({ date: "2026-12-16", stop: 3 }, "2026-12-17", 5);
  assert.equal(s.stop, 0);
  s = tourStep(s, "arrive", now, tour.stops);
  assert.equal(s.back - now.getTime(), 150 * 60e3);
  s = tourStep(s, "leave", now, tour.stops);
  assert.deepEqual([s.stop, s.arrived], [1, false]);
  assert.deepEqual([tourStep(s, "undo", now, tour.stops).stop], [0]);
});

test("opening times are not described as overdue", () => {
  const open = "2026-12-17T11:00:00+09:00";
  assert.equal(timeLeft(open, at(open), true), "現在可以下單");
  assert.equal(timeLeft(open, at(open)), "已逾期");
});
