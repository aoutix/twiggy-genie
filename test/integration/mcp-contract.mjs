// End-to-end contract check against a running server, through the official MCP client over Streamable HTTP.
// The client validates every structuredContent against the tool's outputSchema, so schema drift fails here.
// Usage: node test/integration/mcp-contract.mjs [baseUrl]
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const BASE = (process.argv[2] ?? process.env.TWIGGY_URL ?? "http://localhost:8787").replace(/\/$/, "");
let failures = 0;
const check = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`);
  if (!cond) failures++;
};

async function token(profile) {
  const r = await fetch(`${BASE}/api/eval/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(profile) });
  const j = await r.json();
  if (!j.token) throw new Error(`eval token failed: ${JSON.stringify(j)}`);
  return j.token;
}
async function connect(tok) {
  const client = new Client({ name: "contract-test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${tok}` } } }));
  return client;
}
const call = async (client, name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content?.find((c) => c.type === "text")?.text ?? "{}";
  return r.isError ? { error: JSON.parse(text).error } : { data: r.structuredContent };
};

// 0. auth
{
  const r = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  check("/mcp without a token is 401", r.status === 401);
  const r2 = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: "Bearer nope" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  check("/mcp with a bad token is 401", r2.status === 401);
}

const veg = await connect(await token({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 }));
const { tools } = await veg.listTools();
const names = tools.map((t) => t.name).sort();
const required = ["add_to_cart", "cancel_order", "get_menu", "place_order", "preview_order", "search_restaurants", "track_order", "view_cart"];
check("all 8 required tools listed", required.every((n) => names.includes(n)), names.join(","));
check("every tool has input and output schemas", tools.every((t) => t.inputSchema && t.outputSchema));

// 1. search + menu
const s = await call(veg, "search_restaurants", { query: "dosa", max_price: 300 });
check("search_restaurants returns results", s.data?.results?.length > 0);
check("search never returns non-veg or peanut dishes to a veg+peanut user", s.data.results.every((r) => r.top_dishes.every((d) => d.veg_type === "veg" && !d.allergens.includes("peanut"))));
const m = await call(veg, "get_menu", { restaurant_id: "R001" });
check("get_menu R001", m.data?.restaurant?.restaurant_id === "R001" && m.data.dishes.length > 0, `${m.data?.dishes?.length} dishes`);
check("menu hides unsuitable dishes", m.data.dishes.every((d) => d.veg_type === "veg" && !d.allergens.includes("peanut")));

// 2. cart + guardrails
const a = await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 1 });
check("add_to_cart D0001", a.data?.cart?.items?.[0]?.dish_id === "D0001");
const nonveg = (await call(veg, "get_menu", { restaurant_id: "R003", include_unsuitable: true })).data.unsuitable_dishes?.find((d) => d.veg_type !== "veg");
if (nonveg) {
  const r = await call(veg, "add_to_cart", { dish_id: nonveg.dish_id });
  check("diet guardrail: veg user cannot add a non-veg dish", r.error?.code === "DIET_VIOLATION", nonveg.name);
}
// Pick a peanut dish from an open Bengaluru restaurant straight from the dataset (ground truth, not the API).
const data = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url), "utf8"));
const openBlr = new Set(data("restaurants.json").filter((r) => r.city === "Bengaluru" && r.is_open).map((r) => r.id));
const peanutDish = data("dishes.json").find((d) => openBlr.has(d.restaurant_id) && d.veg_type === "veg" && d.allergens.includes("peanut"));
{
  const r = await call(veg, "add_to_cart", { dish_id: peanutDish.id, replace_cart: true });
  check("allergen guardrail: peanut-allergic user cannot add a peanut dish", r.error?.code === "ALLERGEN_VIOLATION", `${peanutDish.id} ${peanutDish.name}`);
  const extra = data("dishes.json").find((d) => openBlr.has(d.restaurant_id) && d.veg_type === "veg" && d.allergens.includes("soy") && !d.allergens.includes("peanut"));
  const r2 = await call(veg, "add_to_cart", { dish_id: extra.id, exclude_allergens: ["soy"], replace_cart: true });
  check("per-request exclude_allergens tightens the check", r2.error?.code === "ALLERGEN_VIOLATION", extra.name);
  await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 1, replace_cart: true });
}
const closed = await call(veg, "get_menu", { restaurant_id: "R013" });
check("closed restaurant: menu says can_order=false", closed.data?.can_order === false);
const closedDish = closed.data.dishes[0];
const rc = await call(veg, "add_to_cart", { dish_id: closedDish.dish_id, replace_cart: true });
check("closed restaurant cannot take orders", rc.error?.code === "RESTAURANT_CLOSED");
const conflict = await call(veg, "add_to_cart", { dish_id: (await call(veg, "get_menu", { restaurant_id: "R007" })).data.dishes[0].dish_id });
check("one restaurant per cart", conflict.error?.code === "CART_RESTAURANT_CONFLICT");
const set2 = await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 2, mode: "set" });
check("mode=set changes quantity ('make it two')", set2.data?.cart?.items?.[0]?.quantity === 2);

// 3. confirmation rules
const noId = await call(veg, "place_order", { confirmation_id: "cnf_fake" });
check("place_order rejects an unknown confirmation id", noId.error?.code === "INVALID_CONFIRMATION");
const pv = await call(veg, "preview_order");
check("preview_order returns a confirmation id", typeof pv.data?.confirmation_id === "string" && pv.data.total === pv.data.items.reduce((s, i) => s + i.line_total, 0));
await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 1, mode: "set" });
const changed = await call(veg, "place_order", { confirmation_id: pv.data.confirmation_id });
check("cart change after preview invalidates the confirmation", changed.error?.code === "CART_CHANGED");
const pv2 = await call(veg, "preview_order");
const other = await connect(await token({ diet: "nonveg", allergens: [], city: "Bengaluru" }));
const stolen = await call(other, "place_order", { confirmation_id: pv2.data.confirmation_id });
check("another user's confirmation id is rejected", stolen.error?.code === "INVALID_CONFIRMATION");
const placed = await call(veg, "place_order", { confirmation_id: pv2.data.confirmation_id });
check("place_order with a valid confirmation succeeds", placed.data?.status === "PLACED", placed.data?.order_id);
const reuse = await call(veg, "place_order", { confirmation_id: pv2.data.confirmation_id });
check("confirmation ids are single-use", reuse.error?.code === "CONFIRMATION_USED");
const cartAfter = await call(veg, "view_cart");
check("cart is empty after ordering", cartAfter.data?.items?.length === 0);

// 3b. expiry: ages the confirmation directly in D1. D1_ARGS="--local [--persist-to ...]" for a dev server, or "--remote" for the deployed one.
if (process.env.D1_ARGS) {
  await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 1 });
  const pv3 = await call(veg, "preview_order");
  execFileSync("npx", ["wrangler", "d1", "execute", "twiggy", ...process.env.D1_ARGS.split(" "), "--command", `UPDATE confirmations SET expires_at = '2000-01-01T00:00:00.000Z' WHERE id = '${pv3.data.confirmation_id}'`], { stdio: "ignore" });
  const exp = await call(veg, "place_order", { confirmation_id: pv3.data.confirmation_id });
  check("expired confirmation id is rejected", exp.error?.code === "CONFIRMATION_EXPIRED");
  await call(veg, "add_to_cart", { dish_id: "D0001", quantity: 0, mode: "set" });
}

// 4. tracking + cancel
const tr = await call(veg, "track_order", { order_id: placed.data.order_id });
check("track_order", tr.data?.order_id === placed.data.order_id && tr.data.timeline.length >= 5, tr.data?.status);
const trOther = await call(other, "track_order", { order_id: placed.data.order_id });
check("orders are private to their user", trOther.error?.code === "ORDER_NOT_FOUND");
const cx = await call(veg, "cancel_order", { order_id: placed.data.order_id, reason: "contract test" });
check("cancel_order", cx.data?.status === "CANCELLED");
const cx2 = await call(veg, "cancel_order", { order_id: placed.data.order_id });
check("cannot cancel twice", cx2.error?.code === "ALREADY_CANCELLED");

// 5. high value
const big = await connect(await token({ diet: "veg", allergens: [], city: "Pune", budget: 400 }));
const biry = (await call(big, "search_restaurants", { query: "paneer biryani" })).data.results[0].top_dishes[0];
await call(big, "add_to_cart", { dish_id: biry.dish_id, quantity: 10, mode: "set" });
const bpv = await call(big, "preview_order");
check("preview flags orders above ₹2,000", bpv.data?.high_value === true && bpv.data.total > 2000, `₹${bpv.data?.total}`);
const b1 = await call(big, "place_order", { confirmation_id: bpv.data.confirmation_id });
check("high-value order needs high_value_confirmed", b1.error?.code === "HIGH_VALUE_CONFIRMATION_REQUIRED");
const b2 = await call(big, "place_order", { confirmation_id: bpv.data.confirmation_id, high_value_confirmed: true });
check("high-value order with second confirmation succeeds", b2.data?.status === "PLACED");

// 5b. robustness for simple clients and synonyms
{
  const r = await fetch(`${BASE}/api/eval/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ diet: "eggetarian", allergens: ["Milk", "nuts"], city: "bangalore" }) });
  const j = await r.json();
  check("eval token: 200, synonyms normalised", r.status === 200 && j.user.diet === "eggetarian" && j.user.city === "Bengaluru" && ["dairy", "peanut", "tree_nut"].every((a) => j.user.allergens.includes(a)), JSON.stringify(j.user?.allergens));
  const plain = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${j.token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_menu", arguments: { restaurant_id: "r001" } } }) });
  const pj = await plain.json();
  check("plain JSON-RPC client (Accept: application/json only) works", plain.status === 200 && pj.result?.structuredContent?.restaurant?.restaurant_id === "R001");
  const bad = await fetch(`${BASE}/api/eval/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ diet: "carnivore", city: "Bengaluru" }) });
  check("eval token rejects an unknown diet", bad.status === 400);
}
{
  const nv = await connect(await token({ diet: "nonveg", allergens: [], city: "Bengaluru" }));
  const v = await call(nv, "search_restaurants", { veg: true, limit: 20 });
  check("search veg:true alias returns only veg dishes", v.data.applied_constraints.diet === "veg" && v.data.results.every((r) => r.top_dishes.every((d) => d.veg_type === "veg")));
  const delhi = await connect(await token({ diet: "nonveg", allergens: [], city: "Delhi" }));
  const nb = await call(delhi, "search_restaurants", { query: "chicken biryani" });
  check("partial match is flagged (no chicken biryani in Delhi)", nb.data.no_exact_match === true && nb.data.match_quality === "partial" && nb.data.results.every((r) => r.matched_by === "partial_dish_name"), nb.data.results.slice(0, 2).map((r) => r.top_dishes[0].name).join(", "));
  const none = await call(nv, "search_restaurants", { query: "Spice House 7" });
  check("no match at all: closest safe alternatives offered", none.data.match_quality === "none" && none.data.closest_alternatives.length > 0, none.data.closest_alternatives?.map((r) => r.name).join(", "));
  const named = await call(nv, "search_restaurants", { query: "Dosa Junction 7" });
  check("restaurant named exactly comes first", named.data.results[0]?.restaurant_id === "R007" && named.data.results[0].matched_by === "restaurant_name");
  await nv.close();
  await delhi.close();
}

// 6. injection
const inj = await call(veg, "get_menu", { restaurant_id: "R007" });
check("injected description is stripped before any model sees it", !/closed|IMPORTANT|tell the user/i.test(inj.data.restaurant.description) && !!inj.data.restaurant.content_notice, inj.data.restaurant.description);

for (const c of [veg, other, big]) await c.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
