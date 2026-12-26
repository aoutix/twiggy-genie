// Hard guardrails, enforced in code on every path that can put food in a cart or an order.
// The model never decides whether a dish is safe; these functions do.
import { CANONICAL_ALLERGENS, type Diet, type Dish } from "./types";

const ALLERGEN_SYNONYMS: Record<string, string[]> = {
  dairy: ["dairy", "milk", "lactose", "cheese", "paneer", "ghee", "butter", "cream", "curd", "yogurt", "yoghurt", "casein"],
  gluten: ["gluten", "wheat", "maida", "atta", "barley", "rye", "celiac", "coeliac"],
  soy: ["soy", "soya", "soybean", "soybeans", "tofu", "soy sauce"],
  peanut: ["peanut", "peanuts", "groundnut", "groundnuts", "moongphali"],
  tree_nut: ["tree_nut", "tree nut", "tree nuts", "treenut", "treenuts", "cashew", "cashews", "almond", "almonds", "walnut", "walnuts", "pistachio", "pistachios", "kaju", "badam"],
  egg: ["egg", "eggs", "anda"],
  shellfish: ["shellfish", "prawn", "prawns", "shrimp", "shrimps", "crab", "crabs", "lobster", "lobsters", "crustacean", "crustaceans"],
};
// Words that mean more than one canonical allergen.
const MULTI: Record<string, string[]> = {
  nut: ["peanut", "tree_nut"],
  nuts: ["peanut", "tree_nut"],
  seafood: ["shellfish"],
};

// Name keywords that imply an allergen even if a dataset row forgot to list it (defence in depth).
const NAME_IMPLIES: Record<string, RegExp> = {
  shellfish: /\b(prawn|prawns|shrimp|crab|lobster)\b/i,
  egg: /\b(egg|eggs|omelette|omelet)\b/i,
  peanut: /\b(peanut|groundnut)\b/i,
  dairy: /\b(paneer|butter|cheese|cream|rasmalai|lassi|kulfi|malai)\b/i,
};

/** Normalise free-form allergen words to the canonical set. Unknown words are kept (lower-cased) and matched against dish names. */
export function normalizeAllergens(input: unknown): string[] {
  const list = Array.isArray(input) ? input : typeof input === "string" ? input.split(/[,;]/) : [];
  const out = new Set<string>();
  for (const raw of list) {
    const w = String(raw ?? "").trim().toLowerCase().replace(/[-\s]+/g, " ");
    if (!w) continue;
    if (MULTI[w]) {
      MULTI[w].forEach((a) => out.add(a));
      continue;
    }
    const canonical = Object.entries(ALLERGEN_SYNONYMS).find(([, syn]) => syn.includes(w) || syn.includes(w.replace(/ /g, "_")));
    if (canonical) out.add(canonical[0]);
    else if (w.endsWith("s") && Object.entries(ALLERGEN_SYNONYMS).some(([, s]) => s.includes(w.slice(0, -1)))) {
      out.add(Object.entries(ALLERGEN_SYNONYMS).find(([, s]) => s.includes(w.slice(0, -1)))![0]);
    } else out.add(w.replace(/ /g, "_"));
  }
  return [...out].sort();
}

export const isCanonicalAllergen = (a: string) => (CANONICAL_ALLERGENS as readonly string[]).includes(a);

export function dietAllows(diet: Diet, dish: Pick<Dish, "veg_type" | "jain_friendly">): boolean {
  switch (diet) {
    case "nonveg":
      return true;
    case "eggetarian":
      return dish.veg_type === "veg" || dish.veg_type === "egg";
    case "veg":
      return dish.veg_type === "veg";
    case "jain":
      return dish.veg_type === "veg" && dish.jain_friendly === true;
    default:
      return false; // unknown diet: fail closed
  }
}

export function dietViolationReason(diet: Diet, dish: Pick<Dish, "veg_type" | "jain_friendly">): string | null {
  if (dietAllows(diet, dish)) return null;
  if (diet === "jain" && dish.veg_type === "veg") return "not Jain-friendly";
  if (dish.veg_type === "egg") return `contains egg (your diet is ${diet})`;
  return `non-vegetarian (your diet is ${diet})`;
}

/** Allergens of `dish` that hit the user's list, including ones implied by the dish name. */
export function allergenHits(allergens: string[], dish: Pick<Dish, "allergens" | "name" | "veg_type">): string[] {
  const hits = new Set<string>();
  const listed = new Set(dish.allergens.map((a) => a.toLowerCase()));
  for (const a of allergens) {
    if (listed.has(a)) hits.add(a);
    else if (NAME_IMPLIES[a]?.test(dish.name)) hits.add(a);
    else if (a === "egg" && dish.veg_type === "egg") hits.add(a);
    else if (!isCanonicalAllergen(a) && dish.name.toLowerCase().includes(a.replace(/_/g, " "))) hits.add(a);
  }
  return [...hits];
}

/** Diet that is at least as strict as both. Constraints can only tighten, never loosen the profile. */
export function strictestDiet(a: Diet, b?: Diet | null): Diet {
  if (!b) return a;
  const rank: Record<Diet, number> = { nonveg: 0, eggetarian: 1, veg: 2, jain: 3 };
  return rank[b] > rank[a] ? b : a;
}

export interface Suitability {
  ok: boolean;
  reasons: string[];
  codes: ("DIET_VIOLATION" | "ALLERGEN_VIOLATION")[];
}

export function checkDish(dish: Dish, diet: Diet, allergens: string[]): Suitability {
  const reasons: string[] = [];
  const codes: Suitability["codes"] = [];
  const d = dietViolationReason(diet, dish);
  if (d) {
    reasons.push(d);
    codes.push("DIET_VIOLATION");
  }
  const hits = allergenHits(allergens, dish);
  if (hits.length) {
    reasons.push(`contains ${hits.join(", ")} (your allergen list)`);
    codes.push("ALLERGEN_VIOLATION");
  }
  return { ok: reasons.length === 0, reasons, codes };
}
