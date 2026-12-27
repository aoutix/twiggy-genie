# Architecture

Twiggy Genie is one Cloudflare Worker (TypeScript, Hono) with a D1 (SQLite) database and a React front end served as static assets.
The Worker exposes three surfaces over the same commerce core: the REST API (`/api/*`), the remote MCP server (`/mcp`) and Genie,
the chat agent (`/api/chat`). Genie does not get its own shortcuts: it calls the very MCP server that Claude or Cursor call.

## Components

```mermaid
flowchart LR
  subgraph Clients
    A[Claude / Cursor / MCP Inspector]
    B[Genie web app<br/>React + Vite]
  end
  subgraph Worker["Cloudflare Worker (one deploy)"]
    M["/mcp<br/>Streamable HTTP, stateless<br/>bearer token per user"]
    C["/api/chat<br/>Genie agent loop (SSE)"]
    G{{"Confirmation gate<br/>+ stated price limit<br/>(code)"}}
    S["Twiggy MCP server<br/>8 typed tools"]
    R["/api/*<br/>REST + order SSE"]
    K["Commerce core<br/>guardrails · ETA · simulator"]
  end
  D[(D1 / SQLite)]
  L[Gemini<br/>function calling]
  A -->|JSON-RPC| M --> S
  B -->|SSE| C
  C <-->|tool calls| L
  C --> G -->|in-memory MCP client| S
  B --> R --> K
  S --> K --> D
  Cron[[cron every minute]] --> K
```

| Module | Responsibility |
|---|---|
| [src/worker/index.ts](src/worker/index.ts) | Routes, auth middleware, SSE helpers, `/mcp` transport, cron handler |
| [src/worker/commerce.ts](src/worker/commerce.ts) | Search, menus, cart, preview/confirmation, orders, simulator, "your usual" |
| [src/worker/guardrails.ts](src/worker/guardrails.ts) | Diet and allergen rules (`checkDish`), allergen synonyms, inference from dish names |
| [src/worker/injection.ts](src/worker/injection.ts) | Removes instruction-like sentences from restaurant text at seed time |
| [src/worker/mcp.ts](src/worker/mcp.ts) | `createMcpServer(env, user)`: the 8 tools with zod input and output schemas |
| [src/worker/genie/agent.ts](src/worker/genie/agent.ts) | Genie's turn loop: prompt, Gemini calls, tool execution through an MCP client, state hooks |
| [src/worker/genie/gate.ts](src/worker/genie/gate.ts) | "Is this an explicit yes?", two-yes rule above ₹2,000, price limits stated in the chat |
| [src/worker/genie/gemini.ts](src/worker/genie/gemini.ts) | Streaming Gemini client: model fallback, `retryDelay`, stall timeouts, cost |
| [web/](web/) | Chat with tool trace, live cart, order tracking, orders, connect page, profile |

## One Genie turn

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as /api/chat (agent)
  participant G as Gate (code)
  participant L as Gemini
  participant S as MCP server (in-memory)
  participant D as D1
  U->>A: message (SSE opens)
  A->>D: load conversation + gate state
  A->>G: is the message an explicit yes? a new price limit?
  loop up to 8 steps
    A->>L: system prompt (profile, cart, gate status) + history + tool schemas
    L-->>A: text (streamed to the browser) and/or function calls
    A->>G: place_order allowed? preview within stated limit?
    G-->>A: allow / GUARDRAIL_* error returned to the model
    A->>S: callTool(name, args)
    S->>D: commerce core, scoped to this user
    S-->>A: structuredContent (validated against the output schema)
    A-->>U: tool_call / tool_result / cart / preview / order events
  end
  A->>D: save history, gate state, token usage
  A-->>U: done {tool_calls, latency, cost, awaiting_confirmation}
```

After `place_order` succeeds the agent writes the confirmation message itself from the tool result (no further model call), and the
browser opens `GET /api/orders/:id/events` to receive status changes. If the model fails part-way, the turn's history and gate state
are still saved, so a preview the user already saw can still be confirmed.

## Data model

```mermaid
erDiagram
  cities ||--o{ restaurants : "city"
  restaurants ||--o{ dishes : has
  users ||--o{ tokens : "bearer tokens (hashed)"
  users ||--|| carts : owns
  carts ||--o{ cart_items : contains
  dishes ||--o{ cart_items : ""
  users ||--o{ confirmations : "preview_order issues"
  confirmations ||--o| orders : "claimed once by place_order"
  users ||--o{ orders : places
  orders ||--o{ order_events : "status history"
  users ||--o{ conversations : "Genie history + gate state"
  users ||--o{ llm_usage : "tokens, cost"
```

| Table | Key columns and why |
|---|---|
| `restaurants` | `description_raw` (as supplied, never served) and `description_safe` (sanitised, what tools return), `injection_flag`, `is_open`, `lat/lng` |
| `dishes` | `veg_type` (`veg`/`egg`/`nonveg`), `jain_friendly`, `spice_level`, `allergens` (JSON), `price`, `prep_minutes` |
| `users` | Profile: `diet` (CHECK-constrained), `allergens`, `budget`, `city`, address and coordinates; `is_eval` marks users from `/api/eval/token` |
| `tokens` | SHA-256 of the bearer token only; `kind` session (30 days) or eval (7 days) |
| `carts` / `cart_items` | One cart per user, one restaurant per cart; `version` increments on every change |
| `confirmations` | Snapshot of the previewed cart: `cart_version`, items, total, `high_value`, `expires_at` (10 min), `used_at` |
| `orders` | Items and address copied at placing time; `prep_minutes`, `travel_minutes`, `eta_minutes`; `placed_at` drives the simulator |
| `order_events` | One row per status reached (primary key `order_id, status`), written when observed or by the cron |
| `conversations` | Gemini history (last 48 entries) and gate state (pending preview, yes count, stated price limit) |
| `llm_usage` | Tokens and cost per turn; also used for Genie's per-user and global daily turn limits |

`place_order` checks owner, expiry and `cart_version` (a cart changed after the preview is rejected with `CART_CHANGED`), then claims
the confirmation with one conditional `UPDATE … SET used_at = now WHERE id = ? AND used_at IS NULL`, so two concurrent calls cannot
both place an order.

## Guardrails in layers

| Layer | What it enforces |
|---|---|
| Seed time | Injection sanitiser: instruction-like sentences never reach the database's served column |
| Commerce core (every surface) | `checkDish` on search, menu, add, preview and place; closed restaurants rejected; one user per query; confirmation id rules |
| MCP schemas | Typed inputs (enums for diet, allergens, sort) and outputs validated by the client |
| Genie gate (code) | `place_order` only after a preview from an earlier turn plus an explicit yes; two yeses above ₹2,000; the gate supplies the confirmation id and `high_value_confirmed` itself; no preview above a price the user stated |
| Prompt | Behaviour (one clarifying question, closing question, swaps), never safety |

A rule is never enforced only in the prompt. If the model ignores the prompt, the code layers still hold, and the eval scores against the
dataset, not against what the model says.

## Order lifecycle

Status is a pure function of `placed_at` and the clock: ACCEPTED after 20 s, PREPARING after 45 s, then `prep_minutes` and
`travel_minutes` at 3 s per simulated minute until OUT_FOR_DELIVERY and DELIVERED (all configurable in `wrangler.jsonc`). Reads
materialise any missed transitions into `order_events`, and a cron trigger every minute does the same for orders nobody is watching.
Nothing depends on a long-running process, which suits Workers. Cancellation is allowed until OUT_FOR_DELIVERY.

ETA = dish prep time + travel time, where travel = 5 min handover + haversine distance at 20 km/h, capped at 90 minutes.

## Trade-offs

* **One Worker + D1** instead of separate services and Postgres: one deploy, no servers, local dev against the same code and a local
  SQLite. The data (120 restaurants, 3,000 dishes) fits easily; D1 batches give the atomicity the confirmation flow needs.
* **Stateless MCP with JSON responses:** a fresh server per request bound to the token's user. Scales horizontally with no session
  store; the cost is no server-initiated notifications on `/mcp` (order tracking uses SSE on the REST side instead).
* **Genie through an in-memory MCP client** rather than calling commerce functions directly: slightly more overhead, but Genie and
  outside assistants are guaranteed to see the same tools, schemas and errors.
* **Search does the heavy lifting:** it returns the top safe dishes per restaurant, so a typical order is 4 tool calls. Results carry
  `matched_by` and `match_quality`, and an empty search returns `closest_alternatives`, so the model does not search in circles.
* **`is_open` is authoritative; `open_hours` is shown but not enforced**, so results do not depend on the tester's time zone.
* **Cross-city orders are allowed with a warning** rather than blocked, so fixed dish ids in tests work with any profile city.
* **Gemini Flash-Lite on a free-tier key:** cheap and fast enough (p50 turn ≈ 7 s), but rate-limited per minute and per day, which shows
  in the p95 latency. The client falls back between models and honours `retryDelay`; errors tell the user which part still works.

## What I would do next

* OAuth 2.1 for `/mcp` so Claude Desktop connects without `mcp-remote`.
* Enforce `open_hours` in the restaurant's time zone.
* Durable Objects (or D1 polling with backoff) to push order events to many viewers instead of a 2 s poll per stream.
* A paid model tier, prompt caching for the system prompt, and a larger eval set with adversarial injections and multilingual intents.
