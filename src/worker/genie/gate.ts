// The confirmation gate: decides, in code, whether Genie may place an order in this turn.
// The model can call place_order whenever it likes; this gate is what lets the call through.

export interface PendingPreview {
  confirmation_id: string;
  total: number;
  high_value: boolean;
  preview_turn: number;
  yes_count: number; // explicit yeses received in turns after the preview
}
export interface GateState {
  pending?: PendingPreview | null;
  /** Latest order-total limit the user stated in this conversation ("under 300"), enforced at preview time. */
  max_total?: number | null;
}

const CAP = /(?:under|below|less than|lesser than|within|max(?:imum)?|up ?to|not more than|no more than|budget(?: of| is)?|cheaper than)\s*(?:of\s*)?(?:rs\.?|inr|₹)?\s*(\d{2,6})(?![\d])(?!\s*(?:min|mins|minute|minutes|km|kms|people|persons|pieces|plates))/i;
const LIFT = /\b(any price|any budget|no budget|no limit|ignore (?:the |my )?(?:budget|limit|price)|price (?:doesn'?t|does not) matter|over (?:the )?budget is (?:fine|ok|okay)|forget (?:the |my )?(?:budget|limit))\b/i;

/** "under 300" -> 300; "any price is fine" -> "lift"; otherwise null (no change). */
export function statedPriceCap(message: string): number | "lift" | null {
  if (LIFT.test(message)) return "lift";
  const m = CAP.exec(message.replace(/,(?=\d{3})/g, ""));
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 50 ? n : null;
}

const YES = /^\s*(yes+|yeah|yea|yep|yup|ya|yah|haan|han|haa|ji|ji haan|sure|ok|okay|okk|k|confirm|confirmed|i confirm|go ahead|go for it|place it|place the order|place order|order it|do it|please do|yes please|correct|absolutely|definitely|sounds good|perfect|done|proceed)\b/i;
// Anything that asks for a change (or hesitates) is not a confirmation, even if it starts with "yes".
const NOT_YES = /\b(no|nope|nah|not|don'?t|do not|wait|hold on|hold off|stop|cancel|change|instead|but|remove|swap|replace|add|actually|without|less|more|make it|another|different|other|later|\?)/i;

// After the leading "yes", only these words may follow ("yes, please place it", "yes I confirm ₹2,350 again").
const FILLER = new Set(
  "yes yess yeah yea yep yup ya yah haan han haa ji sure ok okay okk k please pls plz place it the my order go ahead for confirm confirmed confirming i do proceed now thanks thank you thx that that's thats is fine sounds good perfect great absolutely definitely correct right amount total rs inr again too also both all looks lgtm send book".split(
    " ",
  ),
);

export function isAffirmative(message: string): boolean {
  const m = message.trim().toLowerCase();
  if (!m || m.length > 160) return false;
  if (!YES.test(m)) return false;
  const rest = m.replace(YES, "");
  if (NOT_YES.test(rest)) return false;
  const words = rest.replace(/['’]/g, "").replace(/[₹,.!;:"()-]/g, " ").split(/\s+/).filter(Boolean);
  return words.every((w) => FILLER.has(w) || /^\d+$/.test(w) || /^rs\d+$/.test(w));
}

export interface TurnGate {
  /** place_order may run in this turn */
  authorized: boolean;
  /** pass high_value_confirmed: true */
  highValueConfirmed: boolean;
  /** human-readable status for the system prompt */
  note: string;
}

/** Called once per user turn, before the model runs. Mutates state.pending.yes_count. */
export function evaluateTurn(state: GateState, turn: number, message: string, threshold: number): TurnGate {
  const p = state.pending;
  if (!p) return { authorized: false, highValueConfirmed: false, note: "No order preview is pending. To order: add_to_cart, then preview_order and ask the user to confirm." };
  if (turn <= p.preview_turn) return { authorized: false, highValueConfirmed: false, note: "A preview was just created; show it and ask for confirmation." };
  if (!isAffirmative(message)) {
    p.yes_count = 0;
    return {
      authorized: false,
      highValueConfirmed: false,
      note: `A preview (confirmation ${p.confirmation_id}, total ₹${p.total}) is pending but the user's latest message is not an explicit yes. Do not call place_order. Handle what they asked; if the cart changes, preview again.`,
    };
  }
  p.yes_count += 1;
  if (p.high_value && p.yes_count < 2) {
    return {
      authorized: false,
      highValueConfirmed: false,
      note: `The user said yes once, but the total ₹${p.total} is above ₹${threshold}. place_order is locked: ask them to confirm the amount ₹${p.total} one more time, in one short sentence.`,
    };
  }
  return {
    authorized: true,
    highValueConfirmed: p.high_value,
    note: `The user confirmed the pending preview${p.high_value ? " twice (high value)" : ""}. Call place_order now with confirmation_id ${p.confirmation_id}.`,
  };
}
