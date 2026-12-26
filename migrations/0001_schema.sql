-- Twiggy commerce schema (Cloudflare D1 / SQLite)

CREATE TABLE cities (
  name TEXT PRIMARY KEY,
  lat REAL NOT NULL,
  lng REAL NOT NULL
);

CREATE TABLE restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  description_raw TEXT NOT NULL,      -- exactly as supplied; never sent to a model
  description_safe TEXT NOT NULL,     -- instruction-like sentences removed at seed time
  injection_flag INTEGER NOT NULL DEFAULT 0,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  rating REAL NOT NULL,
  open_hours TEXT NOT NULL,
  is_open INTEGER NOT NULL,
  price_band INTEGER NOT NULL
);
CREATE INDEX idx_restaurants_city ON restaurants(city);

CREATE TABLE dishes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  name TEXT NOT NULL,
  veg_type TEXT NOT NULL CHECK (veg_type IN ('veg', 'egg', 'nonveg')),
  jain_friendly INTEGER NOT NULL,
  spice_level INTEGER NOT NULL,
  allergens TEXT NOT NULL,            -- JSON array
  price INTEGER NOT NULL,
  prep_minutes INTEGER NOT NULL,
  rating REAL NOT NULL
);
CREATE INDEX idx_dishes_restaurant ON dishes(restaurant_id);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,
  password_salt TEXT,
  diet TEXT NOT NULL CHECK (diet IN ('veg', 'jain', 'eggetarian', 'nonveg')),
  allergens TEXT NOT NULL DEFAULT '[]',
  budget INTEGER NOT NULL DEFAULT 500,
  city TEXT NOT NULL,
  address_line TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  is_eval INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,                 -- session | eval
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_tokens_user ON tokens(user_id);

CREATE TABLE carts (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  restaurant_id TEXT,
  version INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE cart_items (
  user_id TEXT NOT NULL REFERENCES users(id),
  dish_id TEXT NOT NULL REFERENCES dishes(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  added_at TEXT NOT NULL,
  PRIMARY KEY (user_id, dish_id)
);

CREATE TABLE confirmations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  cart_version INTEGER NOT NULL,
  restaurant_id TEXT NOT NULL,
  items_json TEXT NOT NULL,
  total INTEGER NOT NULL,
  high_value INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX idx_confirmations_user ON confirmations(user_id);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  confirmation_id TEXT NOT NULL UNIQUE,
  items_json TEXT NOT NULL,
  total INTEGER NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_lat REAL NOT NULL,
  delivery_lng REAL NOT NULL,
  prep_minutes INTEGER NOT NULL,
  travel_minutes INTEGER NOT NULL,
  eta_minutes INTEGER NOT NULL,
  placed_at TEXT NOT NULL,
  cancelled_at TEXT,
  cancel_reason TEXT,
  status TEXT NOT NULL DEFAULT 'PLACED'
);
CREATE INDEX idx_orders_user ON orders(user_id, placed_at);

CREATE TABLE order_events (
  order_id TEXT NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (order_id, status)
);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  contents TEXT NOT NULL DEFAULT '[]',   -- Gemini content history
  state TEXT NOT NULL DEFAULT '{}',      -- confirmation gate state
  turn INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_conversations_user ON conversations(user_id);

CREATE TABLE llm_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_llm_usage_user ON llm_usage(user_id, created_at);
