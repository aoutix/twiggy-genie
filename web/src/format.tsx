import { Fragment, type ReactNode } from "react";
import type { Diet, OrderStatus } from "./types";

export const rupees = (n: number | null | undefined) =>
  n == null ? "–" : `₹${Math.round(n).toLocaleString("en-IN")}`;

export const DIET_LABEL: Record<Diet, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-vegetarian",
};

export const ALLERGEN_LABEL: Record<string, string> = {
  dairy: "Dairy",
  gluten: "Gluten",
  soy: "Soy",
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  egg: "Egg",
  shellfish: "Shellfish",
};
export const allergenLabel = (a: string) => ALLERGEN_LABEL[a] ?? a.replace(/_/g, " ");

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function clockTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? `Today, ${clockTime(iso)}`
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + `, ${clockTime(iso)}`;
}

/* ---------------- tool names in plain words ---------------- */

const TOOL_WORDS: Record<string, [running: string, done: string]> = {
  search_restaurants: ["Searching restaurants", "Searched restaurants"],
  get_menu: ["Opening the menu", "Opened the menu"],
  add_to_cart: ["Updating the cart", "Updated the cart"],
  view_cart: ["Checking the cart", "Checked the cart"],
  preview_order: ["Preparing the order preview", "Prepared the order preview"],
  place_order: ["Placing the order", "Placed the order"],
  track_order: ["Tracking the order", "Tracked the order"],
  cancel_order: ["Cancelling the order", "Cancelled the order"],
};

export function toolLabel(name: string, running: boolean): string {
  const w = TOOL_WORDS[name];
  if (w) return running ? w[0] : w[1];
  const plain = name.replace(/_/g, " ");
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

const ARG_WORDS: Record<string, (v: unknown) => string | null> = {
  query: (v) => `“${String(v)}”`,
  cuisine: (v) => String(v),
  city: (v) => String(v),
  veg_only: (v) => (v ? "veg only" : null),
  max_price: (v) => `under ${rupees(Number(v))}`,
  min_rating: (v) => `rated ${v}+`,
  max_eta_minutes: (v) => `within ${v} min`,
  min_spice: (v) => `spice ${v}+`,
  max_spice: (v) => `spice up to ${v}`,
  allergens: (v) => (Array.isArray(v) && v.length ? `no ${v.map((a) => allergenLabel(String(a)).toLowerCase()).join(", ")}` : null),
  exclude_allergens: (v) => (Array.isArray(v) && v.length ? `no ${v.map((a) => allergenLabel(String(a)).toLowerCase()).join(", ")}` : null),
  include_closed: (v) => (v ? "closed too" : null),
  sort: (v) => `by ${v}`,
  limit: () => null,
  restaurant_id: (v) => String(v),
  dish_id: (v) => String(v),
  quantity: (v) => `× ${v}`,
  mode: (v) => (v === "set" ? "set qty" : null),
  replace_cart: (v) => (v ? "new cart" : null),
  order_id: (v) => String(v),
  confirmation_id: () => "with confirmation id",
  high_value_confirmed: (v) => (v ? "high value confirmed" : null),
  reason: (v) => `“${String(v)}”`,
};

/** A short, readable summary of a tool call's arguments. */
export function summariseArgs(args: Record<string, unknown> | undefined): string {
  if (!args) return "";
  const out: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    if (v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    const fmt = ARG_WORDS[k];
    const s = fmt ? fmt(v) : typeof v === "object" ? null : `${k.replace(/_/g, " ")} ${String(v)}`;
    if (s) out.push(s);
  }
  return out.slice(0, 5).join(" · ");
}

export const seconds = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

export function usd(n: number | undefined): string {
  if (n == null || Number.isNaN(n)) return "$0";
  if (n === 0) return "$0";
  if (n < 0.0001) return "<$0.0001";
  return `$${n.toFixed(4)}`;
}

/* ---------------- markdown-light ---------------- */

/** **bold** inside one line, rendered as React nodes (never as HTML). */
function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(<strong key={`${key}-b${i++}`}>{m[1]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/**
 * Paragraphs split on blank lines, single line breaks kept, "- " or "* " lines grouped into a list,
 * "1. " lines into a numbered list. Everything is a text node: no HTML from the model reaches the DOM.
 */
export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushPara = () => {
    if (!para.length) return;
    const k = `p${blocks.length}`;
    blocks.push(
      <p key={k}>
        {para.map((l, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            {inline(l, `${k}-${i}`)}
          </Fragment>
        ))}
      </p>,
    );
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const k = `l${blocks.length}`;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, `${k}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushPara();
      const ordered = !bullet;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.replace(/^#{1,6}\s+/, ""));
    }
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
}

export function plainText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1");
}
