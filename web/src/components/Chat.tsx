import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { api } from "../api";
import { allergenLabel, DIET_LABEL, Markdown, rupees } from "../format";
import { Icon } from "../icons";
import type { Genie } from "../useGenie";
import type { ChatItem, Usual, User } from "../types";
import { CartPanel } from "./CartPanel";
import { GuardrailNotice, OrderCard, PreviewCard, ToolRow, TurnFooter } from "./ChatParts";

const SUGGESTIONS = [
  "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
  "Chicken biryani for two",
  "A dessert under ₹150",
  "What's my usual?",
  "Something light and healthy for lunch",
];

export function GuardrailStrip({ user, onEdit }: { user: User; onEdit: () => void }) {
  return (
    <div className="rails" aria-label="Rules Genie follows for you">
      <span className="rails__lead">
        <Icon name="shield" size={16} /> Genie keeps to
      </span>
      <ul className="rails__list">
        <li className="pill">{DIET_LABEL[user.diet]}</li>
        {user.allergens.length ? (
          <li className="pill">No {user.allergens.map((a) => allergenLabel(a).toLowerCase()).join(", ")}</li>
        ) : (
          <li className="pill pill--quiet">No allergens set</li>
        )}
        <li className="pill">Budget {rupees(user.budget)}</li>
        <li className="pill">Asks twice over ₹2,000</li>
        <li className="pill pill--quiet">{user.city}</li>
      </ul>
      <button type="button" className="link rails__edit" onClick={onEdit}>
        Edit profile
      </button>
    </div>
  );
}

function AssistantBubble({
  item,
  latestPreviewId,
  genie,
  onChange,
}: {
  item: Extract<ChatItem, { kind: "assistant" }>;
  latestPreviewId: string | null;
  genie: Genie;
  onChange: () => void;
}) {
  const hasContent = item.parts.length > 0;
  return (
    <div className="msg msg--genie">
      <div className="msg__who" aria-hidden="true">
        Genie
      </div>
      <div className="msg__body">
        <span className="sr-only">Genie said:</span>
        {item.parts.map((p, i) => {
          switch (p.type) {
            case "text":
              return (
                <div key={i} className="msg__text">
                  <Markdown text={p.text} />
                </div>
              );
            case "tool":
              return <ToolRow key={p.call.id || i} call={p.call} result={p.result} interrupted={!item.streaming && !p.result} />;
            case "guardrail":
              return <GuardrailNotice key={i} code={p.code} message={p.message} />;
            case "preview":
              return (
                <PreviewCard
                  key={i}
                  preview={p.preview}
                  active={!genie.streaming && latestPreviewId === `${item.id}:${i}`}
                  onYes={() => genie.send("yes")}
                  onChange={onChange}
                />
              );
            case "order": {
              const o = genie.orders[p.orderId];
              return o ? <OrderCard key={i} order={o} /> : null;
            }
          }
        })}
        {item.streaming && (
          <p className="typing" aria-hidden="true">
            <span />
            <span />
            <span />
            {!hasContent && <em>Genie is thinking</em>}
          </p>
        )}
        {item.error && (
          <div className="msg__error" role="alert">
            <Icon name="alert" size={18} />
            <p>
              {item.error.message}
              {item.error.code && <span className="msg__errcode num"> ({item.error.code})</span>}
            </p>
            {item.retryText && (
              <button type="button" className="ctl" disabled={genie.streaming} onClick={() => genie.retry(item.id)}>
                <Icon name="rotate" size={16} /> Try again
              </button>
            )}
          </div>
        )}
        {item.done && <TurnFooter done={item.done} />}
      </div>
    </div>
  );
}

export function Chat({ user, genie, onEditProfile }: { user: User; genie: Genie; onEditProfile: () => void }) {
  const [draft, setDraft] = useState("");
  const [usual, setUsual] = useState<Usual[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const sheetRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    api
      .usual()
      .then((u) => setUsual(u.usual ?? []))
      .catch(() => {});
  }, [user.id, genie.orderList.length]);

  // Keep the newest message in view while it streams, unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [genie.items]);

  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 180)}px`;
  }, [draft]);

  // The latest preview card is the only one whose buttons work, and only until the next message.
  const latestPreviewId = useMemo(() => {
    for (let i = genie.items.length - 1; i >= 0; i--) {
      const it = genie.items[i];
      if (it.kind === "system") continue;
      if (it.kind === "user") return null;
      // The server says whether it is waiting for a yes; without that, the buttons stay off.
      if (it.done && !it.done.awaiting_confirmation) return null;
      for (let j = it.parts.length - 1; j >= 0; j--) if (it.parts[j].type === "preview") return `${it.id}:${j}`;
      return null;
    }
    return null;
  }, [genie.items]);

  const submit = (text = draft) => {
    if (!text.trim() || genie.streaming) return;
    stick.current = true;
    genie.send(text);
    setDraft("");
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const focusComposer = () => {
    inputRef.current?.focus();
  };

  const cart = genie.cart;
  const cartCount = cart?.item_count ?? 0;
  const empty = genie.items.length === 0;

  return (
    <div className="chatpage">
      <section className="chat" aria-labelledby="chat-h">
        <h1 id="chat-h" className="sr-only">
          Chat with Genie
        </h1>
        <GuardrailStrip user={user} onEdit={onEditProfile} />

        <div
          className="chat__log"
          ref={logRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          aria-label="Conversation"
          aria-busy={genie.streaming}
          tabIndex={-1}
        >
          {empty ? (
            genie.loadingTranscript ? (
              <p className="chat__loading">Loading your last chat…</p>
            ) : (
              <div className="welcome">
                <p className="welcome__eyebrow">
                  Hi {user.name && user.name !== "Eval user" ? user.name.split(" ")[0] : "there"}
                </p>
                <h2 className="welcome__h">Order food in {user.city} by chat.</h2>
                <p className="welcome__lead">
                  Say what you feel like, a price and how soon. Genie searches the menus, fills your cart within your diet and
                  allergens, and orders only after you say yes.
                </p>
                <ul className="suggest" aria-label="Try one of these">
                  {usual[0] && (
                    <li>
                      <button type="button" className="chip chip--usual" onClick={() => submit(`Order my usual from ${usual[0].restaurant_name}`)}>
                        Your usual from {usual[0].restaurant_name}?
                      </button>
                    </li>
                  )}
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button type="button" className="chip" onClick={() => submit(s)} disabled={genie.streaming}>
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          ) : (
            <ol className="msgs">
              {genie.items.map((it) => (
                <li key={it.id}>
                  {it.kind === "user" ? (
                    <div className="msg msg--you">
                      <span className="sr-only">You said:</span>
                      <p>{it.text}</p>
                    </div>
                  ) : it.kind === "system" ? (
                    <p className={`sysline sysline--${it.tone ?? "ok"}`}>
                      <Icon name="receipt" size={16} /> {it.text}
                    </p>
                  ) : (
                    <AssistantBubble item={it} latestPreviewId={latestPreviewId} genie={genie} onChange={focusComposer} />
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="composer-wrap">
          <button
            type="button"
            className="cartbar"
            onClick={() => sheetRef.current?.showModal()}
            aria-haspopup="dialog"
          >
            <Icon name="bag" size={18} />
            <span>
              {cartCount ? (
                <>
                  Cart · {cartCount} {cartCount === 1 ? "item" : "items"} · <span className="num">{rupees(cart!.total)}</span>
                </>
              ) : (
                "Cart is empty"
              )}
            </span>
            <span className="cartbar__open">View cart</span>
          </button>

          {!empty && usual[0] && !genie.streaming && genie.items.length < 3 && (
            <button type="button" className="chip chip--usual chip--inline" onClick={() => submit(`Order my usual from ${usual[0].restaurant_name}`)}>
              Your usual from {usual[0].restaurant_name}?
            </button>
          )}

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label htmlFor="composer-input" className="sr-only">
              Message Genie
            </label>
            <textarea
              id="composer-input"
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKey}
              placeholder={latestPreviewId ? "Reply yes to order, or say what to change" : "What would you like to eat?"}
              aria-describedby="composer-hint"
              autoComplete="off"
            />
            <button type="submit" className="composer__send" disabled={genie.streaming || !draft.trim()} aria-label={genie.streaming ? "Genie is replying" : "Send message"}>
              <Icon name="send" size={18} />
            </button>
          </form>
          <p id="composer-hint" className={genie.streaming ? "composer__hint is-busy" : "composer__hint"}>
            {genie.streaming ? "Genie is replying. You can send once it finishes." : "Enter sends, Shift+Enter adds a line."}
          </p>
        </div>
      </section>

      <aside className="cartside" aria-labelledby="cart-h">
        <CartPanel cart={cart} headingId="cart-h" onClear={async () => genie.setCart(await api.clearCart())} />
      </aside>

      <dialog
        ref={sheetRef}
        className="sheet"
        aria-labelledby="cart-sheet-h"
        onClick={(e) => {
          if (e.target === e.currentTarget) sheetRef.current?.close();
        }}
      >
        <div className="sheet__inner">
          <div className="sheet__grab" aria-hidden="true" />
          <button type="button" className="ctl sheet__close" onClick={() => sheetRef.current?.close()} aria-label="Close cart">
            <Icon name="x" size={18} />
          </button>
          <CartPanel cart={cart} headingId="cart-sheet-h" onClear={async () => genie.setCart(await api.clearCart())} />
        </div>
      </dialog>
    </div>
  );
}
