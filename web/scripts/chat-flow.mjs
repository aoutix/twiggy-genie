// Dev-only: a full Genie conversation in headless Chrome: search, "make it two", preview, yes, live tracking, reload.
// usage: node scripts/chat-flow.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:8787";
const out = process.argv[3] ?? "shots";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const errors = [];
const log = (...m) => console.log("·", ...m);

async function turn(page, text) {
  const before = await page.locator(".turnfoot, .msg__error").count();
  await page.fill("#composer-input", text);
  const sendDisabled = await page.isDisabled(".composer__send");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".composer__send")?.hasAttribute("disabled") || true);
  const t0 = Date.now();
  await page.waitForFunction((n) => document.querySelectorAll(".turnfoot, .msg__error").length > n, before, { timeout: 150000 });
  const last = page.locator(".msg--genie").last();
  log(`"${text}" -> ${Date.now() - t0} ms (send disabled before typing: ${sendDisabled})`);
  console.log("   " + (await last.innerText()).replace(/\n+/g, "\n   "));
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  await page.goto(base + "/");
  await page.selectOption("#demo-diet", "veg");
  await page.click("text=Start the demo");
  await page.waitForSelector(".welcome");

  await turn(page, "Paneer something for dinner, not too spicy, under ₹400");
  await page.screenshot({ path: `${out}/flow-1.png` });
  await turn(page, "make it two");
  if (process.env.FULL) {
    await turn(page, "Add a chicken tikka too");
    await page.screenshot({ path: `${out}/flow-guard.png` });
  }
  await page.screenshot({ path: `${out}/flow-preview.png` });
  const yes = page.locator(".preview .btn--primary").last();
  if (await yes.count()) {
    await yes.click();
    const n = await page.locator(".turnfoot, .msg__error").count();
    await page.waitForFunction((n) => document.querySelectorAll(".turnfoot, .msg__error").length > n, n, { timeout: 150000 });
    log("after yes:", (await page.locator(".msg--genie").last().innerText()).replace(/\n+/g, " | "));
    await page.screenshot({ path: `${out}/flow-order.png` });
    log("waiting for live status lines…");
    await page.waitForSelector(".sysline", { timeout: 90000 }).catch(() => log("no status line within 90 s"));
    await page.waitForTimeout(30000);
    log("status lines:", await page.locator(".sysline").allInnerTexts());
    await page.screenshot({ path: `${out}/flow-tracking.png` });
  } else log("no preview card to confirm");

  await page.reload();
  await page.waitForSelector(".msgs", { timeout: 15000 });
  log("after reload, messages:", await page.locator(".msgs > li").count());
  await page.screenshot({ path: `${out}/flow-reload.png` });

  const token = await page.evaluate(() => localStorage.getItem("twiggy.token"));
  const conv = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("twiggy.conv.")));
  const ph = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await ph.goto(base + "/");
  await ph.evaluate(([t, c]) => {
    localStorage.setItem("twiggy.token", t);
    if (c) localStorage.setItem(c[0], c[1]);
  }, [token, conv]);
  await ph.reload();
  await ph.waitForSelector(".msgs", { timeout: 15000 });
  await ph.waitForTimeout(500);
  await ph.screenshot({ path: `${out}/flow-390.png` });
} finally {
  await browser.close();
  if (errors.length) console.log("ERRORS:\n" + errors.join("\n"));
}
