import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, streamSSE } from "./api";
import { STATUS_LABEL } from "./format";
import type { Cart, ChatItem, DoneInfo, Order, Part, Preview, ToolCall, ToolResult, User } from "./types";

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;
const convKey = (userId: string) => `twiggy.conv.${userId}`;
const TERMINAL = new Set(["DELIVERED", "CANCELLED"]);

export interface Genie {
  items: ChatItem[];
  streaming: boolean;
  conversationId: string | null;
  cart: Cart | null;
  orders: Record<string, Order>;
  orderList: Order[];
  loadingTranscript: boolean;
  send: (text: string) => void;
  retry: (assistantId: string) => void;
  newChat: () => void;
  refreshOrders: () => Promise<void>;
  refreshCart: () => Promise<void>;
  setCart: (c: Cart) => void;
  cancelOrder: (id: string) => Promise<void>;
  announce: string;
}

export function useGenie(user: User): Genie {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(() => localStorage.getItem(convKey(user.id)));
  const [cart, setCart] = useState<Cart | null>(null);
  const [orders, setOrders] = useState<Record<string, Order>>({});
  const [orderIds, setOrderIds] = useState<string[]>([]);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [announce, setAnnounce] = useState("");

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const convRef = useRef(conversationId);
  const streamingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const tracking = useRef(new Map<string, AbortController>());
  const lastStatus = useRef(new Map<string, string>());

  const persistConv = useCallback(
    (id: string | null) => {
      convRef.current = id;
      setConversationId(id);
      if (id) localStorage.setItem(convKey(user.id), id);
      else localStorage.removeItem(convKey(user.id));
    },
    [user.id],
  );

  const upsertOrder = useCallback((o: Order) => {
    setOrders((prev) => ({ ...prev, [o.order_id]: o }));
    setOrderIds((prev) => (prev.includes(o.order_id) ? prev : [o.order_id, ...prev]));
  }, []);

  /** Live order tracking over SSE; each status change also becomes a short line in the chat (G3). */
  const track = useCallback(
    (orderId: string, attempt = 0) => {
      if (tracking.current.has(orderId)) return;
      const ctrl = new AbortController();
      tracking.current.set(orderId, ctrl);
      let ended = false;
      streamSSE(
        "GET",
        `/api/orders/${encodeURIComponent(orderId)}/events`,
        undefined,
        (ev) => {
          if (ev.event === "status") {
            const o = ev.data as Order;
            const prev = lastStatus.current.get(o.order_id);
            lastStatus.current.set(o.order_id, o.status);
            upsertOrder(o);
            if (prev && prev !== o.status) {
              const name = o.restaurant?.name ?? "your restaurant";
              const text =
                o.status === "DELIVERED"
                  ? `Your order from ${name} was delivered.`
                  : o.status === "CANCELLED"
                    ? `Your order from ${name} was cancelled.`
                    : `Your order from ${name} is ${STATUS_LABEL[o.status].toLowerCase()}.`;
              setItems((p) => [...p, { kind: "system", id: uid("s"), text, tone: o.status === "CANCELLED" ? "warn" : "ok" }]);
              setAnnounce(text);
            }
            if (TERMINAL.has(o.status)) ended = true;
          } else if (ev.event === "end") {
            ended = true;
          }
        },
        ctrl.signal,
      )
        .catch(() => {})
        .finally(() => {
          tracking.current.delete(orderId);
          if (!ended && !ctrl.signal.aborted && attempt < 5) {
            setTimeout(() => track(orderId, attempt + 1), 3000 * (attempt + 1));
          }
        });
    },
    [upsertOrder],
  );

  const refreshOrders = useCallback(async () => {
    const { orders: list } = await api.orders(20);
    setOrders((prev) => {
      const next = { ...prev };
      for (const o of list) next[o.order_id] = o;
      return next;
    });
    setOrderIds(list.map((o) => o.order_id));
    for (const o of list) {
      if (!lastStatus.current.has(o.order_id)) lastStatus.current.set(o.order_id, o.status);
      if (!TERMINAL.has(o.status)) track(o.order_id);
    }
  }, [track]);

  const refreshCart = useCallback(async () => {
    setCart(await api.cart());
  }, []);

  // Start-up: cart, orders (and tracking for the active ones), the saved transcript.
  useEffect(() => {
    refreshCart().catch(() => {});
    refreshOrders().catch(() => {});
    const id = convRef.current;
    if (id) {
      setLoadingTranscript(true);
      api
        .conversation(id)
        .then((c) => {
          if (streamingRef.current) return;
          setItems(
            c.messages
              .filter((m) => m.text?.trim())
              .map<ChatItem>((m) =>
                m.role === "user"
                  ? { kind: "user", id: uid("u"), text: m.text }
                  : { kind: "assistant", id: uid("a"), parts: [{ type: "text", text: m.text }], streaming: false },
              ),
          );
        })
        .catch((e) => {
          if (e instanceof ApiError && e.status === 404) persistConv(null);
        })
        .finally(() => setLoadingTranscript(false));
    }
    const trackers = tracking.current;
    return () => {
      abortRef.current?.abort();
      for (const c of trackers.values()) c.abort();
      trackers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const patchAssistant = useCallback((id: string, fn: (a: Extract<ChatItem, { kind: "assistant" }>) => Extract<ChatItem, { kind: "assistant" }>) => {
    setItems((prev) => prev.map((it) => (it.id === id && it.kind === "assistant" ? fn(it) : it)));
  }, []);

  const runTurn = useCallback(
    (text: string, assistantId: string) => {
      streamingRef.current = true;
      setStreaming(true);
      setAnnounce("Genie is replying.");
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let gotDone = false;
      let gotError = false;
      let finalText = "";
      // A turn that sends nothing for 90 s is treated as lost, so the composer never stays locked.
      let timedOut = false;
      let idle: ReturnType<typeof setTimeout> | undefined;
      const bump = () => {
        clearTimeout(idle);
        idle = setTimeout(() => {
          timedOut = true;
          ctrl.abort();
        }, 90_000);
      };
      bump();

      const pushPart = (part: Part) => patchAssistant(assistantId, (a) => ({ ...a, parts: [...a.parts, part] }));

      streamSSE(
        "POST",
        "/api/chat",
        { message: text, ...(convRef.current ? { conversation_id: convRef.current } : {}) },
        (ev) => {
          bump();
          const d = ev.data as Record<string, unknown>;
          switch (ev.event) {
            case "meta":
              if (typeof d.conversation_id === "string") persistConv(d.conversation_id);
              break;
            case "text": {
              const delta = String(d.delta ?? "");
              if (!delta) break;
              finalText += delta;
              patchAssistant(assistantId, (a) => {
                const parts = [...a.parts];
                const last = parts[parts.length - 1];
                if (last && last.type === "text") parts[parts.length - 1] = { type: "text", text: last.text + delta };
                else parts.push({ type: "text", text: delta });
                return { ...a, parts };
              });
              break;
            }
            case "tool_call":
              pushPart({ type: "tool", call: d as unknown as ToolCall });
              break;
            case "tool_result": {
              const r = d as unknown as ToolResult;
              patchAssistant(assistantId, (a) => ({
                ...a,
                parts: a.parts.map((p) => (p.type === "tool" && p.call.id === r.id ? { ...p, result: r } : p)),
              }));
              break;
            }
            case "guardrail":
              pushPart({ type: "guardrail", code: String(d.code ?? "GUARDRAIL"), message: String(d.message ?? "") });
              break;
            case "cart":
              setCart(d as unknown as Cart);
              break;
            case "preview":
              pushPart({ type: "preview", preview: d as unknown as Preview });
              break;
            case "order": {
              const o = d as unknown as Order;
              if (!o?.order_id) break;
              upsertOrder(o);
              if (!lastStatus.current.has(o.order_id)) lastStatus.current.set(o.order_id, o.status);
              patchAssistant(assistantId, (a) =>
                a.parts.some((p) => p.type === "order" && p.orderId === o.order_id)
                  ? a
                  : { ...a, parts: [...a.parts, { type: "order", orderId: o.order_id }] },
              );
              if (!TERMINAL.has(o.status)) track(o.order_id);
              break;
            }
            case "done": {
              gotDone = true;
              const done = d as unknown as DoneInfo;
              if (done.conversation_id) persistConv(done.conversation_id);
              patchAssistant(assistantId, (a) => ({ ...a, done, streaming: false }));
              break;
            }
            case "error":
              gotError = true;
              patchAssistant(assistantId, (a) => ({
                ...a,
                streaming: false,
                retryText: text,
                error: { message: String(d.message ?? "Genie hit an error."), code: d.code ? String(d.code) : undefined },
              }));
              break;
          }
        },
        ctrl.signal,
      )
        .catch((e: unknown) => {
          if ((e as Error).name === "AbortError") return;
          gotError = true;
          const err = e instanceof ApiError ? e : null;
          patchAssistant(assistantId, (a) => ({
            ...a,
            streaming: false,
            retryText: text,
            error: { message: err?.message ?? "The reply stopped unexpectedly.", code: err?.code },
          }));
        })
        .finally(() => {
          clearTimeout(idle);
          if (timedOut && !gotDone && !gotError) {
            gotError = true;
            patchAssistant(assistantId, (a) => ({
              ...a,
              streaming: false,
              retryText: text,
              error: { message: "Genie stopped responding. Your cart is unchanged unless a step above says otherwise.", code: "TIMEOUT" },
            }));
          } else if (!gotDone && !gotError && !ctrl.signal.aborted) {
            patchAssistant(assistantId, (a) => ({
              ...a,
              streaming: false,
              retryText: text,
              error: { message: "The reply was cut off before Genie finished.", code: "STREAM_ENDED" },
            }));
          } else {
            patchAssistant(assistantId, (a) => ({ ...a, streaming: false }));
          }
          streamingRef.current = false;
          setStreaming(false);
          setAnnounce(gotError ? "Genie could not finish the reply." : finalText.trim() ? `Genie: ${finalText.replace(/\*\*/g, "")}` : "Genie replied.");
          if (abortRef.current === ctrl) abortRef.current = null;
        });
    },
    [patchAssistant, persistConv, track, upsertOrder],
  );

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || streamingRef.current) return;
      const assistantId = uid("a");
      setItems((prev) => [
        ...prev,
        { kind: "user", id: uid("u"), text },
        { kind: "assistant", id: assistantId, parts: [], streaming: true },
      ]);
      runTurn(text, assistantId);
    },
    [runTurn],
  );

  const retry = useCallback(
    (assistantId: string) => {
      if (streamingRef.current) return;
      const a = itemsRef.current.find((it) => it.id === assistantId);
      const text = a && a.kind === "assistant" ? (a.retryText ?? "") : "";
      if (!text) return;
      setItems((prev) =>
        prev.map((it) =>
          it.id === assistantId && it.kind === "assistant" ? { ...it, parts: [], error: undefined, done: undefined, streaming: true } : it,
        ),
      );
      runTurn(text, assistantId);
    },
    [runTurn],
  );

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    streamingRef.current = false;
    setStreaming(false);
    persistConv(null);
    setItems([]);
    setAnnounce("Started a new chat.");
  }, [persistConv]);

  const cancelOrder = useCallback(
    async (id: string) => {
      const o = await api.cancelOrder(id, "Cancelled from the orders list");
      lastStatus.current.set(o.order_id, o.status);
      upsertOrder(o);
    },
    [upsertOrder],
  );

  const orderList = orderIds.map((id) => orders[id]).filter(Boolean);

  return {
    items,
    streaming,
    conversationId,
    cart,
    orders,
    orderList,
    loadingTranscript,
    send,
    retry,
    newChat,
    refreshOrders,
    refreshCart,
    setCart,
    cancelOrder,
    announce,
  };
}
