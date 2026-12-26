export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL: string;
  GEMINI_THINKING_BUDGET?: string;
  GEMINI_THINKING_LEVEL?: string;
  GEMINI_FALLBACK_MODELS?: string;
  SIM_SECONDS_PER_MINUTE: string;
  ACCEPT_AFTER_SECONDS: string;
  PREPARING_AFTER_SECONDS: string;
  CONFIRMATION_TTL_SECONDS: string;
  HIGH_VALUE_THRESHOLD: string;
  EVAL_TOKEN_ENABLED: string;
  GENIE_DAILY_TURN_LIMIT: string;
  GENIE_GLOBAL_DAILY_TURN_LIMIT?: string;
}

export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export const DIETS: Diet[] = ["veg", "jain", "eggetarian", "nonveg"];
export type VegType = "veg" | "egg" | "nonveg";

export const CANONICAL_ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"] as const;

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
  created_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description_safe: string;
  injection_flag: boolean;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export type OrderStatus = "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
export const LIFECYCLE: OrderStatus[] = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
