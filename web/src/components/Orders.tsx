import { useEffect, useState } from "react";
import { ApiError } from "../api";
import { rupees, shortDate, STATUS_LABEL } from "../format";
import type { Genie } from "../useGenie";

export function Orders({ genie, onChat }: { genie: Genie; onChat: () => void }) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    genie
      .refreshOrders()
      .catch((e) => setLoadError(e instanceof ApiError ? e.message : "Orders could not load."))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = genie.orderList;

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__h">Your orders</h1>
        <p className="page__lead">Status updates live while an order is on its way. You can cancel until the kitchen starts preparing it.</p>
      </header>

      {loading && list.length === 0 ? (
        <p className="muted">Loading orders…</p>
      ) : loadError ? (
        <p className="msg__error" role="alert">
          {loadError}
        </p>
      ) : list.length === 0 ? (
        <div className="empty">
          <p>No orders yet. Genie places one once you reply yes to an order preview.</p>
          <button type="button" className="btn btn--primary" onClick={onChat}>
            Order with Genie
          </button>
        </div>
      ) : (
        <ul className="olist">
          {list.map((o) => (
            <li key={o.order_id} className="olist__row">
              <div className="olist__main">
                <p className="olist__name">{o.restaurant?.name ?? "Restaurant"}</p>
                <p className="olist__items">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>
                <p className="olist__meta">
                  <span className="num">{o.order_id}</span> · {shortDate(o.placed_at)} · <span className="num">{rupees(o.total)}</span>
                </p>
              </div>
              <div className="olist__side">
                <span className={`status status--${o.status.toLowerCase()}`}>{STATUS_LABEL[o.status]}</span>
                {o.cancellable && (
                  <button
                    type="button"
                    className="ctl ctl--danger"
                    disabled={busyId === o.order_id}
                    onClick={async () => {
                      if (!window.confirm(`Cancel your order from ${o.restaurant?.name ?? "this restaurant"} (${rupees(o.total)})?`)) return;
                      setBusyId(o.order_id);
                      setStatus("");
                      try {
                        await genie.cancelOrder(o.order_id);
                        setStatus(`Order ${o.order_id} is cancelled.`);
                      } catch (e) {
                        setStatus(e instanceof ApiError ? e.message : "The order could not be cancelled.");
                      } finally {
                        setBusyId("");
                      }
                    }}
                    aria-label={`Cancel order ${o.order_id} from ${o.restaurant?.name ?? "restaurant"}`}
                  >
                    {busyId === o.order_id ? "Cancelling…" : "Cancel order"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="form__status" role="status">
        {status}
      </p>
    </div>
  );
}
