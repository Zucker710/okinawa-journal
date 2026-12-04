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

  await page.goto(BASE + "?now=2026-12-17T10:00:00%2B09:00");
  await page.waitForSelector("#page-home .today-card");
  assert.match(await page.locator(".today-card").innerText(), /DAY 03/);
  assert.equal(await page.locator("#page-home .day-preview [data-day]").count(), 4);
  await overflow("home"); await shot("today");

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

  for (const name of ["itinerary", "transport", "food", "bookings", "budget", "preparation"]) {
    await page.goto(BASE + "#" + name);
    await page.waitForSelector(`#page-${name}.active .page-heading`);
    await overflow(name); await shot(name);
  }
  assert.equal(await page.locator("#page-preparation input[data-task]").count(), 11);
  await page.locator("input[data-task=buchi]").check();
  await page.reload();
  assert.ok(await page.locator("input[data-task=buchi]").isChecked(), "checklist must persist");

  await page.goto(BASE + "#food");
  await page.locator("[data-food-filter=american]").click();
  assert.equal(await page.locator(".food-card:visible").count(), 4);

  assert.deepEqual(errors, [], `${width}: page errors`);
  await context.close();
}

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
