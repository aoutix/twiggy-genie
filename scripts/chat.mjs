// Talk to Genie from the terminal. Each argument after the profile is one user turn.
// Usage: node scripts/chat.mjs '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru"}' "order something spicy" "yes"
// Env: TWIGGY_URL (default http://localhost:8787)
import { makeClient } from "../eval/client.mjs";

const c = makeClient(process.env.TWIGGY_URL ?? "http://localhost:8787");
const [profileJson, ...turns] = process.argv.slice(2);
const token = await c.evalToken(JSON.parse(profileJson ?? '{"diet":"veg","allergens":[],"city":"Bengaluru"}'));
let conv;
for (const msg of turns) {
  console.log(`\n> ${msg}`);
  const r = await c.chat(token, msg, conv, {
    onEvent: (e) => {
      if (e.event === "tool_call") console.log(`  [tool] ${e.data.name} ${JSON.stringify(e.data.args)}`);
      else if (e.event === "tool_result") console.log(`  [${e.data.ok ? "ok" : "err"}] ${e.data.name}: ${e.data.summary}`);
      else if (e.event === "guardrail") console.log(`  [guardrail] ${e.data.code}: ${e.data.message}`);
      else if (e.event === "error") console.log(`  [error] ${JSON.stringify(e.data)}`);
    },
  });
  conv = r.conversationId;
  console.log(`Genie: ${r.text.trim()}`);
  if (r.done) console.log(`  (${r.done.tool_calls} tools, ${r.done.latency_ms} ms, $${r.done.cost_usd}, ${r.done.model}, awaiting=${r.done.awaiting_confirmation})`);
}
const orders = await c.api("/api/orders", { token });
console.log(`\norders: ${JSON.stringify(orders.json.orders?.map((o) => ({ id: o.order_id, status: o.status, total: o.total, items: o.items.map((i) => `${i.quantity}x ${i.name}`) })))}`);
