export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export type VegType = "veg" | "egg" | "nonveg";
export type OrderStatus = "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

export const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"] as const;
export const DIETS: Diet[] = ["veg", "jain", "eggetarian", "nonveg"];
export const STATUS_FLOW: OrderStatus[] = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

export interface User {
  id: string;
  email: string | null;
  name: string;
  diet: Diet;
  allergens: string[];
  budget: number;
  city: string;
  address_line: string;
  lat: number;
  lng: number;
  is_eval: boolean;
}

export interface City {
  name: string;
  lat: number;
  lng: number;
}

export interface CartItem {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  prep_minutes: number;
}

export interface Cart {
  cart_version: number;
  restaurant: { restaurant_id: string; name: string; city: string; is_open: boolean } | null;
  items: CartItem[];
  item_count: number;
  subtotal: number;
  delivery_fee: number;
  total: number;
  currency: "INR";
  eta_minutes: number | null;
  delivery_address: string;
  default_budget: number;
  over_budget: boolean;
  high_value: boolean;
  warnings: string[];
}

export interface PreviewItem {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Preview {
  confirmation_id: string;
  expires_at: string;
  restaurant: { restaurant_id: string; name: string } | null;
  items: PreviewItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  eta_minutes: number;
  delivery_address: string;
  over_budget: boolean;
  default_budget: number;
  high_value: boolean;
  requires_high_value_confirmation?: boolean;
  instructions?: string;
}

export interface Order {
  order_id: string;
  status: OrderStatus;
  restaurant: { restaurant_id: string; name: string } | null;
  items: PreviewItem[];
  total: number;
  delivery_address: string;
  placed_at: string;
  eta_minutes: number;
  eta_at: string;
  simulated_seconds_to_delivery: number;
  cancellable: boolean;
  cancel_reason?: string;
  timeline: { status: OrderStatus; reached: boolean; at: string | null }[];
}

export interface Usual {
  restaurant_id: string;
  restaurant_name: string;
  orders: number;
  last_ordered_at: string;
  dishes: { dish_id: string; name: string; times: number }[];
}

export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ToolResult {
  id: string;
  name: string;
  ok: boolean;
  ms: number;
  summary: string;
  error_code?: string;
  result: unknown;
}

export interface DoneInfo {
  conversation_id: string;
  model: string;
  tool_calls: number;
  steps: number;
  latency_ms: number;
  usage?: { input_tokens: number; output_tokens: number };
  cost_usd: number;
  awaiting_confirmation: boolean;
}

export type Part =
  | { type: "text"; text: string }
  | { type: "tool"; call: ToolCall; result?: ToolResult }
  | { type: "guardrail"; code: string; message: string }
  | { type: "preview"; preview: Preview }
  | { type: "order"; orderId: string };

export type ChatItem =
  | { kind: "user"; id: string; text: string }
  | {
      kind: "assistant";
      id: string;
      parts: Part[];
      streaming: boolean;
      done?: DoneInfo;
      error?: { message: string; code?: string };
      retryText?: string;
    }
  | { kind: "system"; id: string; text: string; tone?: "ok" | "warn" };
