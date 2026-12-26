import type { Cart, City, Order, Usual, User } from "./types";

const TOKEN_KEY = "twiggy.token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Called on any 401 so the app can drop the token and show the login screen. */
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

function headers(json: boolean): HeadersInit {
  const h: Record<string, string> = {};
  const t = getToken();
  if (t) h.Authorization = `Bearer ${t}`;
  if (json) h["Content-Type"] = "application/json";
  return h;
}

async function toError(res: Response): Promise<ApiError> {
  let code = `HTTP_${res.status}`;
  let message = res.statusText || "Request failed";
  let details: unknown;
  try {
    const j = await res.json();
    if (j?.error) {
      code = j.error.code ?? code;
      message = j.error.message ?? message;
      details = j.error.details;
    }
  } catch {
    /* not JSON */
  }
  return new ApiError(res.status, code, message, details);
}

export async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: headers(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK", "Twiggy could not be reached. Check your connection and try again.");
  }
  if (res.status === 401 && getToken()) {
    onUnauthorized();
  }
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}

export const api = {
  cities: () => request<{ cities: City[] }>("GET", "/api/cities"),
  login: (email: string, password: string) => request<{ token: string; user: User }>("POST", "/api/auth/login", { email, password }),
  signup: (body: Record<string, unknown>) => request<{ token: string; user: User }>("POST", "/api/auth/signup", body),
  demo: (body: { diet: string; allergens: string[]; city: string; budget: number }) =>
    request<{ token: string; user: User }>("POST", "/api/eval/token", body),
  logout: () => request<{ ok: boolean }>("POST", "/api/auth/logout"),
  me: () => request<{ user: User }>("GET", "/api/me"),
  updateMe: (body: Partial<User>) => request<{ user: User }>("PUT", "/api/me", body),
  cart: () => request<Cart>("GET", "/api/cart"),
  clearCart: () => request<Cart>("DELETE", "/api/cart"),
  orders: (limit = 20) => request<{ orders: Order[] }>("GET", `/api/orders?limit=${limit}`),
  order: (id: string) => request<Order>("GET", `/api/orders/${encodeURIComponent(id)}`),
  cancelOrder: (id: string, reason?: string) => request<Order>("POST", `/api/orders/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {}),
  usual: () => request<{ usual: Usual[] }>("GET", "/api/usual"),
  conversation: (id: string) =>
    request<{ conversation_id: string; turn: number; messages: { role: "user" | "assistant"; text: string }[]; awaiting_confirmation: boolean }>(
      "GET",
      `/api/conversations/${encodeURIComponent(id)}`,
    ),
};

export interface SSEEvent {
  event: string;
  data: unknown;
}

/**
 * Open a Server-Sent Events stream with fetch (EventSource cannot send the Authorization header)
 * and call onEvent for every complete event. Resolves when the stream ends.
 */
export async function streamSSE(
  method: "GET" | "POST",
  path: string,
  body: unknown,
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { ...headers(body !== undefined), Accept: "text/event-stream" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK", "Twiggy could not be reached. Check your connection and try again.");
  }
  if (res.status === 401 && getToken()) onUnauthorized();
  if (!res.ok) throw await toError(res);
  if (!res.body) throw new ApiError(0, "NO_STREAM", "The reply stream did not open.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const flush = (block: string) => {
    let event = "message";
    const data: string[] = [];
    for (const raw of block.split("\n")) {
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      if (!line || line.startsWith(":")) continue;
      const i = line.indexOf(":");
      const field = i === -1 ? line : line.slice(0, i);
      let value = i === -1 ? "" : line.slice(i + 1);
      if (value.startsWith(" ")) value = value.slice(1);
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (!data.length) return;
    const text = data.join("\n");
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      /* keep the raw string */
    }
    onEvent({ event, data: parsed });
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      flush(block);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) flush(buffer);
}
