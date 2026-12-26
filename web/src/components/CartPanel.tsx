import { useState } from "react";
import { allergenLabel, rupees } from "../format";
import { Icon } from "../icons";
import type { Cart } from "../types";
import { Spice, VegMark } from "./bits";

export function CartPanel({ cart, onClear, headingId }: { cart: Cart | null; onClear: () => Promise<void>; headingId: string }) {
  const [clearing, setClearing] = useState(false);
  const empty = !cart || cart.items.length === 0;

  return (
    <div className="cart">
      <div className="cart__head">
        <h2 id={headingId} className="cart__title">
          Your cart
        </h2>
        {!empty && (
          <span className="cart__count">
            {cart!.item_count} {cart!.item_count === 1 ? "item" : "items"}
          </span>
        )}
      </div>

      {empty ? (
        <div className="cart__empty">
          <Icon name="bag" size={22} />
          <p>Nothing here yet. Ask Genie for a dish and it lands in this cart, checked against your diet and allergens.</p>
          {cart && (
            <p className="cart__addr">
              <Icon name="mapPin" size={16} /> Delivers to {cart.delivery_address}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="cart__rest">
            <span className="cart__restname">{cart!.restaurant?.name}</span>
            {cart!.restaurant && !cart!.restaurant.is_open && <span className="badge badge--warn">Closed now</span>}
          </div>

          <ul className="cart__items" aria-label="Items in your cart">
            {cart!.items.map((it) => (
              <li key={it.dish_id} className="cart__item">
                <VegMark type={it.veg_type} />
                <div className="cart__itembody">
                  <div className="cart__itemrow">
                    <span className="cart__itemname">{it.name}</span>
                    <span className="cart__line num">{rupees(it.line_total)}</span>
                  </div>
                  <div className="cart__meta">
                    <span className="num">
                      {it.quantity} × {rupees(it.unit_price)}
                    </span>
                    <Spice level={it.spice_level} />
                    {it.jain_friendly && <span className="tag">Jain</span>}
                    {it.allergens.length > 0 ? (
                      <span className="cart__allergens">Contains {it.allergens.map(allergenLabel).join(", ").toLowerCase()}</span>
                    ) : (
                      <span className="cart__allergens">No listed allergens</span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <dl className="cart__sums">
            <div>
              <dt>Subtotal</dt>
              <dd className="num">{rupees(cart!.subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd className="num">{cart!.delivery_fee ? rupees(cart!.delivery_fee) : "Free"}</dd>
            </div>
            <div className="cart__total">
              <dt>Total</dt>
              <dd className="num">{rupees(cart!.total)}</dd>
            </div>
          </dl>

          <div className="cart__facts">
            {cart!.eta_minutes != null && (
              <p>
                <Icon name="clock" size={16} /> Arrives in about {cart!.eta_minutes} min
              </p>
            )}
            <p>
              <Icon name="mapPin" size={16} /> {cart!.delivery_address}
            </p>
          </div>

          {(cart!.over_budget || cart!.high_value || cart!.warnings.length > 0) && (
            <ul className="cart__warn" aria-label="Cart warnings">
              {cart!.high_value && (
                <li>
                  <Icon name="alert" size={16} /> Over ₹2,000: Genie asks you to confirm the amount a second time.
                </li>
              )}
              {cart!.over_budget && !cart!.warnings.some((w) => /budget/i.test(w)) && (
                <li>
                  <Icon name="alert" size={16} /> Above your {rupees(cart!.default_budget)} budget.
                </li>
              )}
              {cart!.warnings.map((w, i) => (
                <li key={i}>
                  <Icon name="alert" size={16} /> {w}
                </li>
              ))}
            </ul>
          )}

          <p className="cart__note">Genie places the order only after you reply yes to its preview.</p>
          <button
            type="button"
            className="ctl ctl--quiet"
            disabled={clearing}
            onClick={async () => {
              setClearing(true);
              try {
                await onClear();
              } finally {
                setClearing(false);
              }
            }}
          >
            <Icon name="x" size={16} /> Empty the cart
          </button>
        </>
      )}
    </div>
  );
}
