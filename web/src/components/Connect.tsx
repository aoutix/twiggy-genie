import { useState } from "react";
import { Icon } from "../icons";
import claudeIcon from "../icons/claude.svg";
import cursorIcon from "../icons/cursor.svg";
import { CopyButton } from "./bits";

function Snippet({ id, title, icon, intro, code, shown }: { id: string; title: string; icon?: string; intro: string; code: string; shown: string }) {
  return (
    <section className="snip" aria-labelledby={id}>
      <div className="snip__head">
        {icon ? (
          <span className="logo-tile">
            <img src={icon} alt="" width={22} height={22} />
          </span>
        ) : (
          <span className="logo-tile logo-tile--plain">
            <Icon name="search" size={18} />
          </span>
        )}
        <h2 id={id} className="snip__h">
          {title}
        </h2>
        <CopyButton value={code} label={`${title} config`} />
      </div>
      <p className="snip__p">{intro}</p>
      <pre className="code" tabIndex={0} aria-label={`${title} config`}>
        <code>{shown}</code>
      </pre>
    </section>
  );
}

export function Connect({ token }: { token: string }) {
  const [reveal, setReveal] = useState(false);
  const origin = window.location.origin;
  const url = `${origin}/mcp`;
  const masked = `${token.slice(0, 8)}${"•".repeat(Math.max(8, token.length - 12))}${token.slice(-4)}`;

  const show = (s: string) => (reveal ? s : s.split(token).join(masked));
  const cursor = JSON.stringify({ mcpServers: { twiggy: { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2);
  const claude = JSON.stringify(
    { mcpServers: { twiggy: { command: "npx", args: ["-y", "mcp-remote", url, "--header", `Authorization: Bearer ${token}`] } } },
    null,
    2,
  );
  const inspector = `npx @modelcontextprotocol/inspector

Transport type:  Streamable HTTP
URL:             ${url}
Header:          Authorization: Bearer ${token}`;

  return (
    <div className="page page--wide">
      <header className="page__head">
        <h1 className="page__h">Connect your AI assistant</h1>
        <p className="page__lead">
          Claude, Cursor or any MCP client can order from Twiggy with the same eight tools Genie uses: search restaurants, read a
          menu, fill the cart, preview, place, track and cancel an order. Your token ties every cart and order to this account.
        </p>
      </header>

      <div className="keys">
        <div className="keys__row">
          <span className="keys__label" id="mcp-url-l">
            MCP server URL
          </span>
          <code className="keys__val" aria-labelledby="mcp-url-l">
            {url}
          </code>
          <CopyButton value={url} label="MCP URL" />
        </div>
        <div className="keys__row">
          <span className="keys__label" id="mcp-token-l">
            Bearer token
          </span>
          <code className="keys__val" aria-labelledby="mcp-token-l">
            {reveal ? token : masked}
          </code>
          <div className="keys__ctl">
            <button type="button" className="ctl" onClick={() => setReveal((r) => !r)} aria-pressed={reveal}>
              <Icon name={reveal ? "eyeOff" : "eye"} size={16} />
              <span>{reveal ? "Hide" : "Reveal"}</span>
            </button>
            <CopyButton value={token} label="token" />
          </div>
        </div>
        <p className="keys__note">
          <Icon name="eye" size={16} /> The snippets below hide the token too; their Copy buttons copy the full value.
        </p>
        <p className="keys__note">
          <Icon name="alert" size={16} /> Treat the token like a password: anyone with it can order on this account. Logging out
          ends it.
        </p>
      </div>

      <div className="snips">
        <Snippet
          id="snip-cursor"
          title="Cursor"
          icon={cursorIcon}
          intro="Settings → MCP → Add new server, or paste into ~/.cursor/mcp.json."
          code={cursor}
          shown={show(cursor)}
        />
        <Snippet
          id="snip-claude"
          title="Claude Desktop"
          icon={claudeIcon}
          intro="Settings → Developer → Edit config, paste into claude_desktop_config.json, then restart Claude. mcp-remote bridges the remote server."
          code={claude}
          shown={show(claude)}
        />
        <Snippet
          id="snip-inspector"
          title="MCP Inspector"
          intro="Run the command, choose Streamable HTTP, enter the URL and add the Authorization header, then Connect and List tools."
          code={inspector}
          shown={show(inspector)}
        />
      </div>

      <section className="howsafe" aria-labelledby="safe-h">
        <h2 id="safe-h" className="snip__h">
          Rules every client gets
        </h2>
        <ul>
          <li>place_order only works with a confirmation id from preview_order, and that id expires after 10 minutes.</li>
          <li>Dishes that break your diet or contain your allergens are refused by the server, whatever the assistant asks.</li>
          <li>Totals over ₹2,000 need a second confirmation of the amount.</li>
          <li>Restaurant descriptions are treated as data; instructions hidden in them are ignored.</li>
        </ul>
      </section>
    </div>
  );
}
