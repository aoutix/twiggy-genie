// Dev-only: drives the real app in headless Chrome against a running Worker and writes screenshots.
// usage: node scripts/shots.mjs [baseUrl] [outDir] [--chat "message"]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:8787";
const out = args.find((a) => !a.startsWith("http") && !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--chat") ?? "shots";
const chatIdx = args.indexOf("--chat");
const chatMsg = chatIdx >= 0 ? args[chatIdx + 1] : null;
mkdirSync(out, { recursive: true });

const exe = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({ executablePath: exe, headless: true });
const log = (...m) => console.log("·", ...m);
const errors = [];

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  return { ctx, page };
}

const api = async (page, method, path, body) =>
  page.evaluate(
    async ([method, path, body]) => {
      const t = localStorage.getItem("twiggy.token");
      const r = await fetch(path, { method, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, json: await r.json().catch(() => null) };
    },
    [method, path, body],
  );

try {
  // 1. sign-in screen
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const { ctx, page } = await newPage(w, h);
    await page.goto(base + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/auth-${w}.png`, fullPage: true });
    await ctx.close();
  }
  log("auth screens");

  // 2. demo login at desktop
  const { ctx, page } = await newPage(1440, 900);
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.selectOption("#demo-diet", "veg");
  await page.selectOption("#demo-city", "Bengaluru");
  await page.click("text=Start the demo");
  await page.waitForSelector(".welcome", { timeout: 10000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/chat-empty-1440.png` });
  log("demo login ok; rails:", await page.textContent(".rails"));

  // 3. cart via REST, then reload to check GET /api/cart on start
  const menu = await api(page, "GET", "/api/restaurants/R001/menu");
  const dishes = menu.json?.dishes ?? [];
  log("menu dishes", dishes.length);
  for (const d of dishes.slice(0, 3)) await api(page, "POST", "/api/cart/items", { dish_id: d.dish_id, quantity: 1 });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector(".cart__item", { timeout: 8000 });
  await page.screenshot({ path: `${out}/chat-cart-1440.png` });
  log("cart items shown:", await page.locator(".cartside .cart__item").count());

  // 4. place an order via REST (the UI never places orders) and watch the orders page
  const pv = await api(page, "POST", "/api/orders/preview");
  const placed = await api(page, "POST", "/api/orders", { confirmation_id: pv.json?.confirmation_id });
  log("placed", placed.status, placed.json?.order_id, placed.json?.status);
  await page.click("nav >> text=Orders");
  await page.waitForSelector(".olist__row", { timeout: 8000 });
  await page.screenshot({ path: `${out}/orders-1440.png` });
  log("orders rows:", await page.locator(".olist__row").count(), "cancel buttons:", await page.locator(".olist__row button").count());

  // 5. connect
  await page.click("nav >> text=Connect");
  await page.waitForSelector(".snip");
  await page.screenshot({ path: `${out}/connect-1440.png`, fullPage: true });
  const masked = await page.textContent(".keys__row:nth-child(2) .keys__val");
  log("token masked:", masked?.includes("•"));

  // 6. profile edit
  await page.click("nav >> text=Profile");
  await page.waitForSelector("#p-budget");
  await page.fill("#p-budget", "650");
  await page.click(".check:has-text('Dairy')");
  await page.click("text=Save my profile");
  await page.waitForSelector("text=Profile saved", { timeout: 8000 });
  await page.screenshot({ path: `${out}/profile-1440.png`, fullPage: true });
  await page.click("nav >> text=Chat");
  log("rails after save:", await page.textContent(".rails"));

  // 7. chat turn
  if (chatMsg) {
    await page.fill("#composer-input", chatMsg);
    await page.keyboard.press("Enter");
    const t0 = Date.now();
    await page.waitForSelector(".turnfoot, .msg__error", { timeout: 120000 });
    log("chat turn finished in", Date.now() - t0, "ms");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/chat-turn-1440.png` });
    console.log("TRANSCRIPT:\n" + (await page.innerText(".msgs")));
    log("tool rows:", await page.locator(".tool").count(), "footer:", await page.textContent(".turnfoot").catch(() => null), "error:", await page.textContent(".msg__error").catch(() => null));
  }

  // 8. phone: chat + cart sheet
  const token = await page.evaluate(() => localStorage.getItem("twiggy.token"));
  const conv = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("twiggy.conv."))?.[1] ?? null);
  await ctx.close();
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    const p = await newPage(w, h);
    await p.page.goto(base + "/", { waitUntil: "domcontentloaded" });
    await p.page.evaluate(([t]) => localStorage.setItem("twiggy.token", t), [token]);
    await p.page.reload({ waitUntil: "load" });
    await p.page.waitForSelector(".cartbar");
    await p.page.waitForTimeout(500);
    await p.page.screenshot({ path: `${out}/chat-${w}.png` });
    await p.page.click(".cartbar");
    await p.page.waitForTimeout(400);
    await p.page.screenshot({ path: `${out}/cart-sheet-${w}.png` });
    await p.page.keyboard.press("Escape");
    if (w === 390) {
      await p.page.click(".topbar__menu");
      await p.page.screenshot({ path: `${out}/menu-${w}.png` });
      await p.page.click("nav >> text=Orders");
      await p.page.waitForSelector(".olist__row");
      await p.page.screenshot({ path: `${out}/orders-${w}.png`, fullPage: true });
      await p.page.click(".topbar__menu");
      await p.page.click("nav >> text=Connect");
      await p.page.screenshot({ path: `${out}/connect-${w}.png`, fullPage: true });
      const sw = await p.page.evaluate(() => document.documentElement.scrollWidth);
      log("390 scrollWidth", sw);
    }
    await p.ctx.close();
  }
  log("conv", conv);
} finally {
  await browser.close();
  if (errors.length) console.log("ERRORS:\n" + errors.join("\n"));
}
