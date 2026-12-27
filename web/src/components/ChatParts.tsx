import { useId, useState } from "react";
import { clockTime, rupees, seconds, STATUS_LABEL, summariseArgs, toolLabel, usd } from "../format";
import { Icon } from "../icons";
import { STATUS_FLOW, type DoneInfo, type Order, type Preview, type ToolCall, type ToolResult } from "../types";
import { Spinner } from "./bits";

export function ToolRow({ call, result, interrupted }: { call: ToolCall; result?: ToolResult; interrupted?: boolean }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const running = !result && !interrupted;
  const args = summariseArgs(call.args);
  const state = result ? (result.ok ? "ok" : "err") : running ? "run" : "err";

  return (
    <div className={`tool tool--${state}`}>
      <button type="button" className="tool__row" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <span className="tool__state" aria-hidden="true">
          {running ? <Spinner /> : result?.ok ? <Icon name="check" size={14} /> : <Icon name="x" size={14} />}
        </span>
        <span className="tool__text">
          <span className="tool__name">{result && !result.ok ? `${toolLabel(call.name, true)} failed` : toolLabel(call.name, running)}</span>
          {args && <span className="tool__args">{args}</span>}
          {result && (
            <span className="tool__summary">
              {result.ok ? result.summary : `${result.error_code ?? "Error"}: ${result.summary}`}
            </span>
          )}
          {interrupted && !result && <span className="tool__summary">No result: the reply stopped.</span>}
        </span>
        <span className="tool__ms num">{result ? seconds(result.ms) : running ? "running" : ""}</span>
        <Icon name="chevronDown" size={16} className={open ? "tool__chev is-open" : "tool__chev"} />
      </button>
      <div id={panelId} className="tool__raw" hidden={!open}>
        <p className="tool__rawlabel">
          <code>{call.name}</code> arguments
        </p>
        <pre>{JSON.stringify(call.args ?? {}, null, 2)}</pre>
        {result && (
          <>
            <p className="tool__rawlabel">Result{result.ok ? "" : ` (${result.error_code ?? "error"})`}</p>
            <pre>{JSON.stringify(result.result, null, 2)}</pre>
          </>
        )}
      </div>
    </div>
  );
}

export function GuardrailNotice({ code, message }: { code: string; message: string }) {
  return (
    <div className="guard" role="note">
      <Icon name="shield" size={18} />
      <p>
        <strong>Blocked by guardrail: {code}</strong>
        {message ? ` — ${message}` : ""}
      </p>
    </div>
  );
}

export function PreviewCard({
  preview,
  active,
  onYes,
  onChange,
}: {
  preview: Preview;
  active: boolean;
  onYes: () => void;
  onChange: () => void;
}) {
  const hv = preview.high_value || preview.requires_high_value_confirmation;
  const headId = useId();
  return (
    <section className="card preview" aria-labelledby={headId}>
      <div className="card__head">
        <h3 id={headId} className="card__title">
          Confirm your order
        </h3>
        <span className="card__sub">{preview.restaurant?.name}</span>
      </div>
      <ul className="preview__items">
        {preview.items.map((it) => (
          <li key={it.dish_id}>
            <span className="num preview__qty">{it.quantity}×</span>
            <span className="preview__name">{it.name}</span>
            <span className="num">{rupees(it.line_total)}</span>
          </li>
        ))}
      </ul>
      <dl className="preview__sums">
        {preview.delivery_fee > 0 && (
          <div>
            <dt>Delivery</dt>
            <dd className="num">{rupees(preview.delivery_fee)}</dd>
          </div>
        )}
        <div className="preview__total">
          <dt>Total</dt>
          <dd className="num">{rupees(preview.total)}</dd>
        </div>
      </dl>
      <div className="preview__facts">
        <p>
          <Icon name="clock" size={16} /> About {preview.eta_minutes} min
        </p>
        <p>
          <Icon name="mapPin" size={16} /> {preview.delivery_address}
        </p>
      </div>
      {preview.over_budget && (
        <p className="preview__warn">
          <Icon name="alert" size={16} /> Above your {rupees(preview.default_budget)} budget.
        </p>
      )}
      {hv && (
        <p className="preview__warn">
          <Icon name="alert" size={16} /> This is over ₹2,000, so Genie will ask you to confirm the amount a second time.
        </p>
      )}
      {active ? (
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={onYes}>
            Yes, place order
          </button>
          <button type="button" className="btn btn--secondary" onClick={onChange}>
            Change something
          </button>
        </div>
      ) : (
        <p className="preview__expired">This preview is no longer the latest.</p>
      )}
    </section>
  );
}

export function OrderCard({ order }: { order: Order }) {
  const headId = useId();
  const cancelled = order.status === "CANCELLED";
  const reachedAt = (s: string) => order.timeline?.find((t) => t.status === s);
  const currentIdx = STATUS_FLOW.indexOf(order.status);
  return (
    <section className={`card order ${cancelled ? "order--cancelled" : ""}`} aria-labelledby={headId}>
      <div className="card__head">
        <h3 id={headId} className="card__title">
          {cancelled ? "Order cancelled" : order.status === "DELIVERED" ? "Order delivered" : "Order placed"}
        </h3>
        <span className="card__sub num">{order.order_id}</span>
      </div>
      <p className="order__line">
        {order.restaurant?.name} · {order.items.reduce((n, i) => n + i.quantity, 0)} {order.items.reduce((n, i) => n + i.quantity, 0) === 1 ? "item" : "items"} · <span className="num">{rupees(order.total)}</span>
        {!cancelled && order.status !== "DELIVERED" && order.eta_at && <> · due by {clockTime(order.eta_at)}</>}
      </p>
      <ol className="timeline" aria-label="Order status">
        {STATUS_FLOW.map((s, i) => {
          const t = reachedAt(s);
          const reached = t?.reached ?? i <= currentIdx;
          const isNow = !cancelled && s === order.status;
          return (
            <li key={s} className={`timeline__step ${reached ? "is-done" : ""} ${isNow ? "is-now" : ""}`} aria-current={isNow ? "step" : undefined}>
              <span className="timeline__dot" aria-hidden="true" />
              <span className="timeline__label">{STATUS_LABEL[s]}</span>
              <span className="timeline__at num">
                {t?.at ? (reached ? clockTime(t.at) : cancelled ? "" : <><span className="sr-only">expected </span><span aria-hidden="true">~</span>{clockTime(t.at)}</>) : ""}
              </span>
            </li>
          );
        })}
        {cancelled && (
          <li className="timeline__step is-cancel is-now" aria-current="step">
            <span className="timeline__dot" aria-hidden="true" />
            <span className="timeline__label">Cancelled</span>
            <span className="timeline__at num">{clockTime(reachedAt("CANCELLED")?.at)}</span>
          </li>
        )}
      </ol>
      {cancelled && order.cancel_reason && <p className="order__reason">{order.cancel_reason}</p>}
    </section>
  );
}

export function TurnFooter({ done }: { done: DoneInfo }) {
  const tools = done.tool_calls ?? 0;
  return (
    <p className="turnfoot num" title={done.model ? `Model ${done.model}` : undefined}>
      {tools} {tools === 1 ? "tool" : "tools"} · {seconds(done.latency_ms ?? 0)} · {usd(done.cost_usd)}
    </p>
  );
}
