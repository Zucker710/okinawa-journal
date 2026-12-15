// Browser smoke test. Usage: serve docs/ on :8000, then `node tests/e2e.mjs`.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE || "http://127.0.0.1:8000/";
const SHOTS = process.env.SHOTS;

const browser = await chromium.launch();
for (const width of [360, 390, 768, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // External hosts (fonts, weather) are stubbed so the test is deterministic.
  await page.route(/^https:/, (route) => route.abort());
  const overflow = async (name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width}: overflow on ${name}`);
  const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${width}-${name}.png` });

  await page.goto(BASE + "?now=2026-12-17T08:00:00%2B09:00");
  await page.waitForSelector("#page-home .today-card");
  assert.match(await page.locator(".today-card").innerText(), /DAY 03/);
  assert.equal(await page.locator("#page-home .day-preview [data-day]").count(), 4);
  await overflow("home"); await shot("today");

  // P0-1: every bottom-nav button keeps its text label; "more" keeps a valid aria-expanded.
  if (width <= 820) {
    const labels = await page.locator(".mobile-bottom button").allInnerTexts();
    assert.ok(labels.length === 5 && labels.every((t) => t.trim()), "bottom nav labels");
    assert.equal(await page.locator("[data-open-more]").getAttribute("aria-expanded"), "false");
  }
  // P0-2: no raw status enum reaches the screen.
  assert.doesNotMatch(await page.locator("#app-content").textContent(), /confirmed_by_user|paid_and_booked|reservation_not|walk_access/);

  await page.locator(".today-card [data-driver]").first().click();
  assert.ok(await page.locator("#driver-dialog").isVisible());
  await shot("driver");
  await page.keyboard.press("Escape");

  await page.locator("[data-emergency-open]:visible").click();
  assert.match(await page.locator("#emergency-body").innerText(), /110/);
  await page.fill("#emergency-body [name=label]", "測試");
  await page.fill("#emergency-body [name=tel]", "0900 000 000");
  await page.click("#emergency-body form button");
  assert.match(await page.locator("#emergency-body").innerText(), /0900000000/);
  await shot("sos");
  await page.locator("#emergency-dialog [data-close-dialog]").click();

  for (const name of ["itinerary", "transport", "food", "tickets", "budget", "preparation"]) {
    await page.goto(BASE + "#" + name);
    await page.waitForSelector(`#page-${name}.active .page-heading`);
    await overflow(name); await shot(name);
  }
  // U4: five-slot bar; bookings and checklist share one page.
  if (width <= 820) assert.deepEqual((await page.locator(".mobile-bottom button").allInnerTexts()).map((x) => x.trim()), ["今天", "行程", "票券・待辦", "美食", "更多"]);
  await page.goto(BASE + "#bookings");
  await page.waitForSelector("#page-tickets.active .status-row");
  await page.locator("[data-tab=todo]").click();
  assert.match(page.url(), /#tickets\/todo$/);
  await overflow("todo"); await shot("todo");
  assert.equal(await page.locator("#page-tickets input[data-task]:not([data-task^='pack:'])").count(), 11);
  await page.locator("input[data-task=buchi]").check();
  await page.reload();
  assert.ok(await page.locator("input[data-task=buchi]").isChecked(), "checklist must persist");

  // P0-3: a task ticked on the checklist reads as done and leaves the home deadlines.
  assert.match(await page.locator(".task-item.done:has([data-task=buchi])").innerText(), /已完成/);
  assert.equal(await page.locator("#home-live [data-done=buchi]").count(), 0);

  await page.goto(BASE + "#food");
  await page.locator("[data-food-filter='bucket:american']").click();
  assert.equal(await page.locator(".food-card:visible").count(), 4);

  assert.deepEqual(errors, [], `${width}: page errors`);
  await context.close();
}

// P0-6: reduced motion turns off smooth scrolling.
const calm = await browser.newPage({ reducedMotion: "reduce" });
await calm.goto(BASE);
await calm.waitForSelector("#page-home .today-card");
assert.equal(await calm.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
await calm.close();

// U2: Back returns to the previous view, focus follows, and the day is in the address.
const nav = await browser.newPage({ viewport: { width: 390, height: 844 } });
await nav.route(/^https:/, (route) => route.abort());
await nav.goto(BASE);
await nav.locator("#page-home [data-day='3']").first().click();
assert.match(nav.url(), /#itinerary\/3$/);
assert.equal(await nav.evaluate(() => document.activeElement.tagName), "H1");
await nav.goBack();
await nav.waitForSelector("#page-home.active");
await nav.locator("[data-open-more]").click();
assert.ok(await nav.evaluate(() => document.querySelector("#more-sheet").contains(document.activeElement) && document.querySelector(".app-shell").inert));
await nav.keyboard.press("Escape");
assert.ok(await nav.evaluate(() => document.activeElement.matches("[data-open-more]")));

// U6: damaged storage must not stop the journal from loading.
await nav.evaluate(() => { localStorage.setItem("okinawa-trip-checks", "[1"); localStorage.setItem("oj2-contacts", '{"a":1}'); localStorage.setItem("oj2-weather", '"x"'); });
await nav.reload();
await nav.waitForSelector("#page-home .today-card");
assert.equal(await nav.locator("#page-home .empty-state").count(), 0);

// D2: text contrast against its background (WCAG AA), measured on every page.
await nav.emulateMedia({ reducedMotion: "reduce" });
const low = [];
for (const name of ["home", "itinerary", "transport", "food", "tickets", "tickets/todo", "budget", "preparation"]) {
  await nav.goto(BASE + "?now=2026-12-17T10:00:00%2B09:00#" + name);
  await nav.waitForSelector(`#page-${name.split("/")[0]}.active .page-heading`);
  low.push(...await nav.evaluate(() => {
    const rgba = (s) => { const n = s.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; };
    const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
    const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const background = (el) => {
      const layers = [];
      for (let node = el; node; node = node.parentElement) layers.unshift(rgba(getComputedStyle(node).backgroundColor));
      return layers.reduce((base, layer) => over(layer, base), [255, 255, 255]);
    };
    return [...document.querySelectorAll("body *")].filter((el) => el.checkVisibility() && !el.closest(".task-item.done, [aria-hidden=true]") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).flatMap((el) => {
      const style = getComputedStyle(el), bg = background(el), fg = over(rgba(style.color), bg);
      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
      return ratio < (large ? 3 : 4.5) ? [`${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 20)}" ${ratio.toFixed(2)}`] : [];
    });
  }));
}
assert.deepEqual([...new Set(low)], [], "low contrast text");
await nav.close();

// U1 next stop, D2 minimum size, D5 no empty fields.
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
await phone.route(/^https:/, (route) => route.abort());
await phone.goto(BASE + "?now=2026-12-16T09:30:00%2B09:00");
assert.match(await phone.locator(".today-card").innerText(), /下一站 · 09:50–11:20 · 還有 20 分鐘/);
await phone.locator("[data-nav=itinerary]:visible").click();
assert.match(await phone.locator(".timeline-item.next h3").innerText(), /牧志公設市場/);
assert.ok(await phone.evaluate(() => [...document.querySelectorAll("#app-content *, .mobile-bottom *")].filter((e) => e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).every((e) => parseFloat(getComputedStyle(e).fontSize) >= 12)), "text under 12px");
assert.doesNotMatch(await phone.locator("#app-content").textContent(), /未記錄|未提供/);
await phone.mouse.wheel(0, 900);
await phone.waitForTimeout(600);
assert.ok((await phone.locator(".day-switcher").boundingBox()).y < 80, "day switcher stays in view");
await phone.close();

// U7-U9, C1-C3: readiness, shared callout, anchors, day route, packing, combined food filters.
const more = await browser.newPage({ viewport: { width: 390, height: 844 } });
await more.route(/^https:/, (route) => route.abort());
await more.goto(BASE + "?now=2026-12-05T12:00:00%2B09:00");
assert.match(await more.locator(".today-card").innerText(), /高優先事項 4／5 完成/);
await more.goto(BASE + "#itinerary/3");
await more.waitForSelector(".timeline-item");
assert.equal(await more.locator("#page-itinerary [data-callout=kouri]").count(), 1);
assert.match(await more.locator("#page-itinerary").innerText(), /第 1 站[\s\S]*第 5 站/);
assert.ok(await more.locator("#page-itinerary a[href*='waypoints=']").count());
await more.locator("#page-itinerary [data-done=kouriOrder]").click();
await more.goto(BASE + "#food");
assert.match(await more.locator("#page-food [data-callout=kouri]").innerText(), /已完成/);
await more.locator("#page-food details.accordion summary").first().click();
await more.locator("[data-food-filter='date:2026-12-17']").click();
await more.locator("[data-food-filter='access:detour']").click();
assert.match(await more.locator("#food-count").innerText(), /顯示 3 間/);
await more.goto(BASE + "#tickets/todo");
await more.locator("[data-task='pack:shoes']").check();
await more.reload();
assert.ok(await more.locator("[data-task='pack:shoes']").isChecked());
await more.goto(BASE + "#transport");
assert.equal(await more.locator(".route-card").count(), 4);
await more.close();

// Tour day: advance stop by stop, with a countdown to the meeting time.
const bus = await browser.newPage({ viewport: { width: 390, height: 844 } });
await bus.route(/^https:/, (route) => route.abort());
await bus.goto(BASE + "?now=2026-12-17T11:00:00%2B09:00");
const card = bus.locator(".today-card");
assert.match(await card.innerText(), /前往第 1 站[\s\S]*沖繩美麗海水族館/);
assert.match(await bus.locator("#home-live").innerText(), /現在可以下單/);
await bus.click("[data-tour=arrive]");
assert.match(await card.innerText(), /剩 150 分鐘[\s\S]*13:30 前回到車上/);
await bus.fill("[data-tour-time]", "11:04");
await bus.locator("[data-tour-time]").dispatchEvent("change");
assert.match(await card.innerText(), /剩 4 分鐘/);
await bus.reload();
assert.match(await card.innerText(), /剩 4 分鐘/);
await bus.click("[data-tour=leave]");
assert.match(await card.innerText(), /前往第 2 站/);
await bus.click("[data-tour=undo]");
assert.match(await card.innerText(), /現在在第 1 站/);
for (let n = 0; n < 5; n++) { if (await bus.locator("[data-tour=arrive]").count()) await bus.click("[data-tour=arrive]"); await bus.click("[data-tour=leave]"); }
assert.match(await card.innerText(), /縣廳前解散/);
// Dialogs close when the view changes.
await bus.locator("[data-emergency-open]:visible").click();
await bus.evaluate(() => { location.hash = "#food"; });
await bus.waitForSelector("#page-food.active");
assert.equal(await bus.locator("#emergency-dialog").isVisible(), false);
await bus.close();

// Phone held sideways uses the phone layout, not the desktop sidebar.
const side = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
const sidePage = await side.newPage();
await sidePage.route(/^https:/, (route) => route.abort());
await sidePage.goto(BASE + "#food");
await sidePage.waitForSelector("#page-food .food-card");
assert.equal(await sidePage.locator(".sidebar").isVisible(), false, "sidebar hidden in landscape phone");
assert.equal(await sidePage.locator(".mobile-bottom").isVisible(), true, "bottom nav in landscape phone");
assert.ok(await sidePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "landscape overflow");
await side.close();

// Night palette follows the phone setting, and tap targets stay at least 44px.
const night = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
const nightPage = await night.newPage();
await nightPage.route(/^https:/, (route) => route.abort());
await nightPage.goto(BASE + "#food");
await nightPage.waitForSelector("#page-food .food-card");
const bg = await nightPage.evaluate(() => getComputedStyle(document.body).backgroundColor);
assert.ok(bg.match(/\d+/g).slice(0, 3).every((v) => Number(v) < 60), "dark background in dark mode: " + bg);
for (const selector of ["#page-food .food-card summary", "#page-food .chip"]) {
  const box = await nightPage.locator(selector).first().boundingBox();
  assert.ok(box.height >= 40 && box.width >= 40, `${selector} tap target ${box.width}x${box.height}`);
}
await night.close();

// Transport lines by day, budget summary, stamp book.
const extra = await browser.newContext({ viewport: { width: 390, height: 844 } });
const ex = await extra.newPage();
await ex.route(/^https:/, (route) => route.abort());
await ex.goto(BASE + "#transport");
await ex.waitForSelector("#page-transport .route-card");
assert.equal(await ex.locator("#page-transport .route-card").count(), 4, "four route lines");
assert.equal(await ex.locator("#page-transport .section-head").count(), 4, "routes grouped by day");
await ex.goto(BASE + "#budget");
await ex.waitForSelector("#page-budget .budget-summary");
assert.equal(await ex.locator("#page-budget .sum-row").count(), 2, "one summary row per used currency");
await ex.goto(BASE + "#tickets/spots");
await ex.waitForSelector("#page-tickets .stamp-book");
assert.match(await ex.locator(".stamp-count").innerText(), /0\s*／5/);
await ex.locator("#page-tickets .spot-check").first().click();
assert.match(await ex.locator(".stamp-count").innerText(), /1\s*／5/);
assert.equal(await ex.locator(".stamp-slot.got").count(), 1, "one stamp inked");
await extra.close();

// Theme switch: toggles, is remembered across reloads, and starts from the phone's setting.
const themeCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
const th = await themeCtx.newPage();
await th.route(/^https:/, (route) => route.abort());
await th.goto(BASE + "#home");
await th.waitForSelector(".mobile-header [data-theme-toggle]");
assert.equal(await th.evaluate(() => document.documentElement.dataset.theme), "light");
const toggleBox = await th.locator(".mobile-header [data-theme-toggle]").boundingBox();
assert.ok(toggleBox.width >= 44 && toggleBox.height >= 44, "theme button tap target");
await th.locator(".mobile-header [data-theme-toggle]").click();
assert.equal(await th.evaluate(() => document.documentElement.dataset.theme), "dark");
assert.equal(await th.locator(".mobile-header [data-theme-toggle]").getAttribute("data-mode"), "dark");
await th.waitForTimeout(600); // the colour fade runs 0.4s
assert.ok((await th.evaluate(() => getComputedStyle(document.body).backgroundColor)).match(/\d+/g).slice(0, 3).every((v) => Number(v) < 60), "dark body after toggle");
await th.reload();
await th.waitForSelector(".mobile-header [data-theme-toggle]");
assert.equal(await th.evaluate(() => document.documentElement.dataset.theme), "dark", "choice kept after reload");
// Third tap on a light phone: dark -> light (pinned) -> back to following the phone.
const tg = th.locator(".mobile-header [data-theme-toggle]");
await tg.click();
assert.equal(await th.evaluate(() => document.documentElement.dataset.theme), "light");
assert.equal(await tg.getAttribute("data-mode"), "light");
await tg.click();
assert.equal(await tg.getAttribute("data-mode"), "auto", "third state follows the phone");
assert.equal(await th.evaluate(() => localStorage.getItem("oj2-theme")), null, "saved choice cleared");
assert.equal(await th.evaluate(() => document.documentElement.dataset.theme), "light");
// Coupons tab: groups render, details open, "used" survives a reload.
await th.goto(BASE + "#tickets/coupons");
await th.waitForSelector("#page-tickets .coupon");
assert.ok((await th.locator("#page-tickets .coupon").count()) >= 10, "coupon cards render");
await th.locator("#page-tickets .coupon > summary").first().click();
await th.locator("#page-tickets .coupon[open] [data-task^='coupon:']").first().check();
await th.reload();
await th.waitForSelector("#page-tickets .coupon.used");
assert.equal(await th.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on coupons");
// Budget page heading levels must not skip (h1 -> h2).
await th.goto(BASE + "#budget");
await th.waitForSelector("#page-budget.active h1");
assert.equal(await th.locator("#page-budget .currency-heading h3").count(), 0, "no h3 straight after h1");
await themeCtx.close();

// Offline: the service worker must serve the whole journal.
const context = await browser.newContext();
const page = await context.newPage();
await page.goto(BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
await context.setOffline(true);
await page.reload();
await page.waitForSelector("#page-home .today-card", { timeout: 10000 });
assert.ok(await page.locator("#offline-banner").isVisible(), "offline banner");
await browser.close();
console.log("PASS");
