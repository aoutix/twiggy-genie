import { useCallback, useEffect, useRef, useState } from "react";
import { api, getToken, setToken, setUnauthorizedHandler } from "./api";
import { Auth } from "./components/Auth";
import { Chat } from "./components/Chat";
import { Connect } from "./components/Connect";
import { Orders } from "./components/Orders";
import { Profile } from "./components/Profile";
import { Icon, Mark, type IconName } from "./icons";
import type { User } from "./types";
import { useGenie } from "./useGenie";

type View = "chat" | "orders" | "connect" | "profile";
const PATHS: Record<View, string> = { chat: "/", orders: "/orders", connect: "/connect", profile: "/profile" };
const NAV: { view: View; label: string; icon: IconName }[] = [
  { view: "chat", label: "Chat", icon: "message" },
  { view: "orders", label: "Orders", icon: "receipt" },
  { view: "connect", label: "Connect", icon: "plug" },
  { view: "profile", label: "Profile", icon: "user" },
];
const TITLES: Record<View, string> = {
  chat: "Genie by Twiggy: order food by chat",
  orders: "Your orders · Twiggy Genie",
  connect: "Connect your AI assistant · Twiggy Genie",
  profile: "Your profile · Twiggy Genie",
};

function viewFromPath(): View {
  const p = window.location.pathname.replace(/\/+$/, "") || "/";
  return (Object.keys(PATHS) as View[]).find((v) => PATHS[v] === p) ?? "chat";
}

function Shell({ user, token, onUser, onLogout }: { user: User; token: string; onUser: (u: User) => void; onLogout: () => void }) {
  const genie = useGenie(user);
  const [view, setView] = useState<View>(viewFromPath);
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const onPop = () => setView(viewFromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    document.title = TITLES[view];
    if (first.current) {
      first.current = false;
      return;
    }
    // Move focus to the new view's heading for screen-reader and keyboard users.
    requestAnimationFrame(() => {
      const h = mainRef.current?.querySelector<HTMLElement>("h1");
      if (h) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    });
  }, [view]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        document.querySelector<HTMLElement>(".topbar__menu")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const go = useCallback((v: View) => {
    setMenuOpen(false);
    setView(v);
    if (window.location.pathname !== PATHS[v]) window.history.pushState(null, "", PATHS[v]);
  }, []);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go("chat");
          }}
          aria-label="Twiggy Genie, chat"
        >
          <Mark /> <span>Twiggy</span>
          <span className="brand__sub">Genie</span>
        </a>

        <nav id="mainnav" className={menuOpen ? "nav is-open" : "nav"} aria-label="Main">
          <ul>
            {NAV.map((n) => (
              <li key={n.view}>
                <a
                  href={PATHS[n.view]}
                  aria-current={view === n.view ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    go(n.view);
                  }}
                >
                  <Icon name={n.icon} size={18} />
                  <span>{n.label}</span>
                </a>
              </li>
            ))}
            <li className="nav__logout">
              <button type="button" onClick={onLogout}>
                <Icon name="logOut" size={18} />
                <span>Log out</span>
              </button>
            </li>
          </ul>
        </nav>

        <div className="topbar__end">
          {view === "chat" && (
            <button type="button" className="btn btn--primary btn--sm" onClick={genie.newChat} disabled={genie.items.length === 0 && !genie.conversationId}>
              <Icon name="plus" size={16} /> New chat
            </button>
          )}
          <button type="button" className="ctl topbar__logout" onClick={onLogout} aria-label="Log out">
            <Icon name="logOut" size={16} /> <span>Log out</span>
          </button>
          <button
            type="button"
            className="ctl topbar__menu"
            aria-expanded={menuOpen}
            aria-controls="mainnav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name={menuOpen ? "x" : "menu"} size={20} />
          </button>
        </div>
      </header>

      <main id="main" ref={mainRef} className={`main main--${view}`}>
        {view === "chat" && <Chat user={user} genie={genie} onEditProfile={() => go("profile")} />}
        {view === "orders" && <Orders genie={genie} onChat={() => go("chat")} />}
        {view === "connect" && <Connect token={token} />}
        {view === "profile" && (
          <Profile
            user={user}
            onSaved={(u) => {
              onUser(u);
              genie.refreshCart().catch(() => {});
            }}
          />
        )}
      </main>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {genie.announce}
      </div>
    </div>
  );
}

export function App() {
  const [token, setTok] = useState<string | null>(getToken);
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(!!getToken());

  const logoutLocal = useCallback(() => {
    setToken(null);
    setTok(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logoutLocal);
  }, [logoutLocal]);

  useEffect(() => {
    if (!token || user) return;
    setBooting(true);
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => logoutLocal())
      .finally(() => setBooting(false));
  }, [token, user, logoutLocal]);

  if (!token || (!user && !booting)) {
    return (
      <Auth
        onAuthed={(t, u) => {
          setToken(t);
          setTok(t);
          setUser(u);
          if (window.location.pathname !== "/") window.history.replaceState(null, "", "/");
        }}
      />
    );
  }
  if (!user) {
    return (
      <div className="boot" role="status">
        <Mark size={28} /> Opening Genie…
      </div>
    );
  }
  return (
    <Shell
      key={user.id}
      user={user}
      token={token}
      onUser={setUser}
      onLogout={async () => {
        try {
          await api.logout();
        } catch {
          /* the token is dropped locally either way */
        }
        logoutLocal();
      }}
    />
  );
}
