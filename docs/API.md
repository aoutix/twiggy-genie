# Twiggy HTTP API

Base URL: the Worker origin (local: `http://localhost:8787`). JSON in, JSON out. Errors look like
`{"error": {"code": "SOME_CODE", "message": "human readable", "details": {...}}}`.

Auth: `Authorization: Bearer <token>`. The same token works for `/api/*` and for the MCP endpoint `/mcp`.

## Auth and profile

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/eval/token` | `{"diet": "veg"\|"jain"\|"eggetarian"\|"nonveg", "allergens": [...], "city": "...", "budget": 500}` | `200 {"token", "user"}`: a fresh user with that profile |
| POST | `/api/auth/signup` | `{email, password (8+), name, diet, allergens, budget, city, address_line, lat?, lng?}` | `201 {token, user}` |
| POST | `/api/auth/login` | `{email, password}` | `{token, user}` |
| POST | `/api/auth/logout` | – | `{ok: true}` |
| GET | `/api/me` | – | `{user}` |
| PUT | `/api/me` | any profile fields | `{user}` |
| GET | `/api/cities` | – | `{cities: [{name, lat, lng}]}` (no auth) |

`user` = `{id, email, name, diet, allergens: string[], budget, city, address_line, lat, lng, is_eval}`.
Allergens are normalised to `dairy, gluten, soy, peanut, tree_nut, egg, shellfish` (synonyms such as "milk", "nuts", "prawns" are mapped).
If `lat/lng` are omitted the city centre is used.

## Commerce

| Method | Path | Notes |
|---|---|---|
| GET | `/api/restaurants?query=&cuisine=&max_price=&max_eta_minutes=&min_spice=&max_spice=&min_rating=&veg_only=&include_closed=&sort=&limit=` | same output as the `search_restaurants` MCP tool |
| GET | `/api/restaurants/:id/menu?query=&include_unsuitable=` | same as `get_menu` |
| GET | `/api/cart` | Cart (below) |
| POST | `/api/cart/items` | `{dish_id, quantity?, mode?: "add"\|"set", replace_cart?}` → `{action, dish_id, dish_name, cart}` |
| DELETE | `/api/cart` | empties the cart → Cart |
| POST | `/api/orders/preview` | → Preview with `confirmation_id` |
| POST | `/api/orders` | `{confirmation_id, high_value_confirmed?}` → Order |
| GET | `/api/orders?limit=` | `{orders: Order[]}` newest first |
| GET | `/api/orders/:id` | Order |
| POST | `/api/orders/:id/cancel` | `{reason?}` → Order |
| GET | `/api/orders/:id/events` | **SSE**: `event: status` (data = Order) on every change, `event: end` when DELIVERED/CANCELLED |
| GET | `/api/usual` | `{usual: [{restaurant_id, restaurant_name, orders, last_ordered_at, dishes: [{dish_id, name, times}]}]}` |

Cart:
```json
{"cart_version": 3, "restaurant": {"restaurant_id": "R001", "name": "Chaat Hub 1", "city": "Bengaluru", "is_open": true} | null,
 "items": [{"dish_id": "D0001", "name": "Mysore Masala Dosa", "quantity": 2, "unit_price": 343, "line_total": 686,
            "veg_type": "veg", "jain_friendly": false, "spice_level": 4, "allergens": [], "prep_minutes": 10}],
 "item_count": 2, "subtotal": 686, "delivery_fee": 0, "total": 686, "currency": "INR", "eta_minutes": 27,
 "delivery_address": "City centre, Bengaluru", "default_budget": 500, "over_budget": true, "high_value": false, "warnings": ["..."]}
```

Preview: `{confirmation_id, expires_at, restaurant: {restaurant_id, name}, items: [{dish_id, name, quantity, unit_price, line_total}], subtotal, delivery_fee, total, eta_minutes, delivery_address, over_budget, default_budget, high_value, requires_high_value_confirmation, instructions}`

Order: `{order_id, status: "PLACED"|"ACCEPTED"|"PREPARING"|"OUT_FOR_DELIVERY"|"DELIVERED"|"CANCELLED", restaurant: {restaurant_id, name}, items: [...], total, delivery_address, placed_at, eta_minutes (real-world estimate), eta_at (when the demo simulator delivers), simulated_seconds_to_delivery, cancellable, cancel_reason?, timeline: [{status, reached, at}]}`

## Genie chat

`POST /api/chat` body `{"message": "...", "conversation_id": "conv_..." (omit to start a new one)}` → **SSE stream** (`text/event-stream`).
Read it with `fetch` + a stream reader (EventSource cannot send the Authorization header). Events, in order:

| event | data |
|---|---|
| `meta` | `{conversation_id, turn, model}`: keep `conversation_id` for the next message |
| `text` | `{delta}`: append to the assistant bubble (markdown-light: `**bold**`, line breaks, `- ` lists) |
| `tool_call` | `{id, name, args}` |
| `tool_result` | `{id, name, ok, ms, summary, error_code?, result}`: match to the call by `id` |
| `guardrail` | `{code, message}`: a code-level guardrail blocked something (show it distinctly) |
| `cart` | Cart: replace the live cart panel |
| `preview` | Preview: show a confirmation card ("Reply yes to confirm") |
| `order` | Order: show an order card and start tracking it via `/api/orders/:id/events` |
| `done` | `{conversation_id, model, tool_calls, steps, latency_ms, usage: {input_tokens, output_tokens}, cost_usd, awaiting_confirmation}` |
| `error` | `{message, code?}`. Codes: `RATE_LIMITED` (Genie's daily turn limits), `LLM_RATE_LIMITED` (the model provider's quota), `LLM_UNAVAILABLE`, `LLM_INTERRUPTED`, `LLM_NOT_CONFIGURED`. When the model fails part-way, everything the turn already did (cart changes, a preview, a stated price limit) is saved with the conversation, so the next message continues from there |

Text can arrive both before and after tool calls in one turn (the model may speak, call tools, then speak again).

`GET /api/conversations/:id` → `{conversation_id, turn, messages: [{role: "user"|"assistant", text}], awaiting_confirmation}` for reloading a chat.

## MCP

`POST /mcp` (Streamable HTTP, stateless, JSON responses), `Authorization: Bearer <token>`.
Tools: `search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order`.
