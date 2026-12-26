// Small client for the Twiggy HTTP API and the Genie SSE chat stream. Used by the eval runner and scripts/chat.mjs.

export function makeClient(base) {
  base = base.replace(/\/$/, "");
  async function api(path, { token, method = "GET", body } = {}) {
    const r = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: r.status, json };
  }

  async function evalToken(profile) {
    const r = await api("/api/eval/token", { method: "POST", body: profile });
    if (!r.json.token) throw new Error(`eval token failed (${r.status}): ${JSON.stringify(r.json)}`);
    return r.json.token;
  }

  /** One Genie turn. Returns the parsed events plus the assistant's visible text. */
  async function chat(token, message, conversationId, { onEvent, timeoutMs = 180_000 } = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const t0 = Date.now();
    const events = [];
    let text = "";
    try {
      const r = await fetch(base + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ message, conversation_id: conversationId ?? undefined }),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) {
        const body = await r.text();
        return { events: [{ event: "error", data: { message: `HTTP ${r.status}: ${body.slice(0, 200)}` } }], text: "", ms: Date.now() - t0 };
      }
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const block = buf.slice(0, i);
          buf = buf.slice(i + 2);
          let event = "message";
          let data = "";
          for (const line of block.split("\n")) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) data += line.slice(5).trim();
          }
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch {
            parsed = data;
          }
          const ev = { event, data: parsed, t: Date.now() - t0 };
          events.push(ev);
          if (event === "text") text += parsed.delta;
          onEvent?.(ev);
        }
      }
    } catch (e) {
      events.push({ event: "error", data: { message: String(e?.message ?? e) } });
    } finally {
      clearTimeout(timer);
    }
    const meta = events.find((e) => e.event === "meta")?.data;
    const done = events.find((e) => e.event === "done")?.data;
    return { events, text, conversationId: meta?.conversation_id ?? conversationId, done, ms: Date.now() - t0 };
  }

  return { api, evalToken, chat, base };
}
