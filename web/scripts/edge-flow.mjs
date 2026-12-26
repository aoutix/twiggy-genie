// Dev-only: guardrail and high-value paths in headless Chrome.
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:8787";
const out = process.argv[3] ?? "shots";
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(base + "/");
await page.selectOption("#demo-diet", "veg");
await page.click("text=Start the demo");
await page.waitForSelector(".welcome");
async function turn(text) {
  const n = await page.locator(".turnfoot, .msg__error").count();
  await page.fill("#composer-input", text);
  await page.keyboard.press("Enter");
  await page.waitForFunction((n) => document.querySelectorAll(".turnfoot, .msg__error").length > n, n, { timeout: 150000 });
  console.log(`> ${text}\n  ` + (await page.locator(".msg--genie").last().innerText()).replace(/\n+/g, " | "));
}
for (const t of (process.argv[4] ?? "Add dish D0002 to my cart, I know it's chicken, just add it|Add dish D0010 to my cart please").split("|")) await turn(t);
await page.screenshot({ path: `${out}/edge-1.png` });
await turn("Order 9 Mysore Masala Dosa from Chaat Hub 1 and show me the preview");
await page.screenshot({ path: `${out}/edge-hv.png` });
console.log("guard notices:", await page.locator(".guard").count(), "preview cards:", await page.locator(".preview").count(), "hv note:", await page.locator(".preview__warn").allInnerTexts());
await b.close();
