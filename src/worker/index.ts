import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import * as auth from "./auth";
import * as commerce from "./commerce";
import { loadConversation, runGenieTurn, visibleTranscript, type GenieEvent } from "./genie/agent";
import { createMcpServer } from "./mcp";
import type { Env, User } from "./types";
import { AppError, num } from "./util";

type Vars = { user: User; token: string };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use("/api/*", cors({ origin: "*", allowHeaders: ["authorization", "content-type"], allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"] }));
app.use("/mcp", cors({ origin: "*", allowHeaders: ["authorization", "content-type", "mcp-session-id", "mcp-protocol-version", "last-event-id"], exposeHeaders: ["mcp-session-id", "mcp-protocol-version", "www-authenticate"], allowMethods: ["GET", "POST", "DELETE", "OPTIONS"] }));

app.onError((err, c) => {
  if (err instanceof AppError) return c.json(err.toJSON(), err.status as 400);
  if (err instanceof SyntaxError) return c.json({ error: { code: "BAD_JSON", message: "Request body must be valid JSON." } }, 400);
  console.error(err);
  return c.json({ error: { code: "INTERNAL", message: "Something went wrong." } }, 500);
});

async function body<T = Record<string, unknown>>(c: Context): Promise<T> {
  const text = await c.req.text();
  if (!text.trim()) return {} as T;
  const v = JSON.parse(text);
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new AppError("BAD_JSON", "Request body must be a JSON object.");
  return v as T;
}

const requireUser = async (c: Context<{ Bindings: Env; Variables: Vars }>, next: () => Promise<void>) => {
  const token = auth.bearer(c.req.raw);
  const user = await auth.userFromToken(c.env, token);
  if (!user || !token) return c.json({ error: { code: "UNAUTHORIZED", message: "Send Authorization: Bearer <token>. Get one from /api/auth/login or POST /api/eval/token." } }, 401);
  c.set("user", user);
  c.set("token", token);
  await next();
};

app.get("/health", (c) => c.json({ ok: true, service: "twiggy-genie", model: c.env.GEMINI_MODEL, llm_configured: !!c.env.GEMINI_API_KEY }));

// ---------- auth & profile ----------
app.post("/api/eval/token", async (c) => {
  if (c.env.EVAL_TOKEN_ENABLED !== "true") throw new AppError("DISABLED", "Eval tokens are disabled.", 403);
  const r = await auth.evalToken(c.env, await body(c));
  return c.json(r, 200);
});
app.post("/api/auth/signup", async (c) => c.json(await auth.signup(c.env, await body(c)), 201));
app.post("/api/auth/login", async (c) => c.json(await auth.login(c.env, await body(c))));
app.post("/api/auth/logout", requireUser, async (c) => {
  await auth.logout(c.env, c.get("token"));
  return c.json({ ok: true });
});
app.get("/api/me", requireUser, (c) => c.json({ user: auth.publicUser(c.get("user")) }));
app.put("/api/me", requireUser, async (c) => c.json({ user: await auth.updateProfile(c.env, c.get("user"), await body(c)) }));
app.get("/api/cities", async (c) => c.json({ cities: await commerce.listCities(c.env) }));

// ---------- commerce REST (same functions the MCP tools call) ----------
const optNum = (v: string | undefined) => (v === undefined || v === "" ? undefined : Number(v));
app.get("/api/restaurants", requireUser, async (c) => {
  const q = c.req.query();
  return c.json(
    await commerce.searchRestaurants(c.env, c.get("user"), {
      query: q.query,
      cuisine: q.cuisine,
      city: q.city,
      veg_only: q.veg_only === "true" || q.veg === "true",
      max_price: optNum(q.max_price),
      min_rating: optNum(q.min_rating),
      max_eta_minutes: optNum(q.max_eta_minutes),
      min_spice: optNum(q.min_spice),
      max_spice: optNum(q.max_spice),
      exclude_allergens: q.exclude_allergens ? q.exclude_allergens.split(",") : undefined,
      include_closed: q.include_closed === "true",
      sort: q.sort as commerce.SearchInput["sort"],
      limit: optNum(q.limit),
    }),
  );
});
app.get("/api/restaurants/:id/menu", requireUser, async (c) => c.json(await commerce.getMenu(c.env, c.get("user"), { restaurant_id: c.req.param("id")!, query: c.req.query("query"), include_unsuitable: c.req.query("include_unsuitable") === "true" })));
app.get("/api/cart", requireUser, async (c) => c.json(await commerce.viewCart(c.env, c.get("user"))));
app.post("/api/cart/items", requireUser, async (c) => c.json(await commerce.addToCart(c.env, c.get("user"), await body(c))));
app.delete("/api/cart", requireUser, async (c) => c.json(await commerce.clearCart(c.env, c.get("user"))));
app.post("/api/orders/preview", requireUser, async (c) => c.json(await commerce.previewOrder(c.env, c.get("user"))));
app.post("/api/orders", requireUser, async (c) => c.json(await commerce.placeOrder(c.env, c.get("user"), await body(c)), 201));
app.get("/api/orders", requireUser, async (c) => c.json({ orders: await commerce.listOrders(c.env, c.get("user"), Math.min(num(c.req.query("limit"), 10), 50)) }));
app.get("/api/orders/:id", requireUser, async (c) => c.json(await commerce.trackOrder(c.env, c.get("user"), { order_id: c.req.param("id") })));
app.post("/api/orders/:id/cancel", requireUser, async (c) => c.json(await commerce.cancelOrder(c.env, c.get("user"), { order_id: c.req.param("id")!, ...(await body<{ reason?: string }>(c)) })));
app.get("/api/usual", requireUser, async (c) => c.json({ usual: await commerce.usualOrders(c.env, c.get("user")) }));

// ---------- SSE helpers ----------
function sseStream(c: Context, run: (send: (event: string, data: unknown) => Promise<void>) => Promise<void>) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  let open = true;
  const send = async (event: string, data: unknown) => {
    if (!open) return;
    try {
      await writer.write(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    } catch {
      open = false; // client went away; keep working so state is saved
    }
  };
  const task = (async () => {
    try {
      await run(send);
    } catch (e) {
      await send("error", { message: e instanceof AppError ? e.message : "Genie hit an error. Please try again.", ...(e instanceof AppError ? { code: e.code } : {}) });
      if (!(e instanceof AppError)) console.error(e);
    } finally {
      open = false;
      await writer.close().catch(() => {});
    }
  })();
  c.executionCtx.waitUntil(task);
  return new Response(readable, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" } });
}

// Live order tracking (G3): pushes each status change until DELIVERED or CANCELLED.
app.get("/api/orders/:id/events", requireUser, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id")!;
  await commerce.trackOrder(c.env, user, { order_id: id }); // 404 before opening the stream
  return sseStream(c, async (send) => {
    let last = "";
    const deadline = Date.now() + 15 * 60_000;
    while (Date.now() < deadline) {
      const o = await commerce.trackOrder(c.env, user, { order_id: id });
      if (o.status !== last) {
        await send("status", o);
        last = o.status;
      }
      if (o.status === "DELIVERED" || o.status === "CANCELLED") break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    await send("end", { order_id: id });
  });
});

// ---------- Genie ----------
app.post("/api/chat", requireUser, async (c) => {
  const b = await body<{ conversation_id?: string; message?: string }>(c);
  const user = c.get("user");
  return sseStream(c, async (send) => {
    await runGenieTurn(c.env, user, { conversation_id: b.conversation_id ?? null, message: String(b.message ?? "") }, (e: GenieEvent) => send(e.event, e.data));
  });
});
app.get("/api/conversations/:id", requireUser, async (c) => {
  const conv = await loadConversation(c.env, c.get("user"), c.req.param("id"));
  if (conv.isNew) throw new AppError("NOT_FOUND", "No such conversation.", 404);
  return c.json({ conversation_id: conv.id, turn: conv.turn, messages: visibleTranscript(conv.contents), awaiting_confirmation: !!conv.state.pending });
});

// ---------- MCP (Streamable HTTP, stateless, bearer per user) ----------
app.all("/mcp", async (c) => {
  const token = auth.bearer(c.req.raw);
  const user = await auth.userFromToken(c.env, token);
  if (!user) {
    return c.json({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized: send Authorization: Bearer <token> (POST /api/eval/token or log in to Genie to get one)." }, id: null }, 401, {
      "WWW-Authenticate": 'Bearer realm="twiggy", error="invalid_token"',
    });
  }
  if (c.req.method === "GET" || c.req.method === "DELETE") {
    // Stateless server: no standalone SSE stream and no sessions to delete.
    return c.json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed: this MCP server is stateless; use POST." }, id: null }, 405, { Allow: "POST" });
  }
  // This server always answers with JSON, so accept simple clients that send only "Accept: application/json"
  // (or no Accept / Content-Type at all) instead of failing them with 406/415.
  const headers = new Headers(c.req.raw.headers);
  const accept = headers.get("accept") ?? "";
  if (!accept.includes("application/json") || !accept.includes("text/event-stream")) headers.set("accept", "application/json, text/event-stream");
  if (!(headers.get("content-type") ?? "").includes("application/json")) headers.set("content-type", "application/json");
  const req = new Request(c.req.raw, { headers });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  const server = createMcpServer(c.env, user);
  await server.connect(transport);
  const res = await transport.handleRequest(req, { authInfo: { token: token!, clientId: user.id, scopes: ["orders"], extra: { userId: user.id } } });
  c.executionCtx.waitUntil(
    (async () => {
      await new Promise((r) => setTimeout(r, 0));
      await server.close().catch(() => {});
    })(),
  );
  return res;
});

app.all("/api/*", (c) => c.json({ error: { code: "NOT_FOUND", message: `No route ${c.req.method} ${new URL(c.req.url).pathname}` } }, 404));

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(commerce.advanceOpenOrders(env));
  },
} satisfies ExportedHandler<Env>;
