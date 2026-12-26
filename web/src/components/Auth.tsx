import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { DIET_LABEL } from "../format";
import { Icon, Mark } from "../icons";
import type { City, Diet, User } from "../types";
import { AllergenField, CityField, DietField, FieldError } from "./ProfileFields";

type Mode = "login" | "signup";

function useCities() {
  const [cities, setCities] = useState<City[]>([]);
  useEffect(() => {
    api
      .cities()
      .then((r) => setCities(r.cities))
      .catch(() => setCities(["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune"].map((name) => ({ name, lat: 0, lng: 0 }))));
  }, []);
  return cities;
}

function ProductSample() {
  return (
    <div className="sample" aria-hidden="true">
      <div className="sample__bar">
        <Mark size={16} /> Genie
      </div>
      <div className="sample__body">
        <div className="msg msg--you">
          <p>Spicy and veg under ₹350, here in 45 minutes</p>
        </div>
        <div className="sample__tool">
          <Icon name="check" size={14} />
          <span className="tool__name">Searched restaurants</span>
          <span className="tool__args">veg only · under ₹350 · within 45 min</span>
          <span className="tool__ms num">0.3 s</span>
        </div>
        <div className="sample__tool">
          <Icon name="check" size={14} />
          <span className="tool__name">Updated the cart</span>
          <span className="tool__args">D0001 · × 1</span>
          <span className="tool__ms num">0.2 s</span>
        </div>
        <div className="sample__guard">
          <Icon name="shield" size={16} />
          <span>Skipped two dishes with peanut, from your profile.</span>
        </div>
        <div className="sample__cart">
          <div className="sample__cartrow">
            <span className="vegmark vegmark--veg">
              <svg viewBox="0 0 10 10">
                <circle cx="5" cy="5" r="2.6" fill="currentColor" />
              </svg>
            </span>
            <span>Mysore Masala Dosa</span>
            <span className="num">₹343</span>
          </div>
          <div className="sample__cartrow sample__cartrow--meta">
            <span>Chaat Hub 1 · about 27 min</span>
            <span className="sample__yes">Reply yes to order</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Auth({ onAuthed }: { onAuthed: (token: string, user: User) => void }) {
  const cities = useCities();
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState<"" | "login" | "signup" | "demo">("");
  const [status, setStatus] = useState("");
  const [demoStatus, setDemoStatus] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [address, setAddress] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState("500");

  const [demoDiet, setDemoDiet] = useState<Diet>("veg");
  const [demoCity, setDemoCity] = useState("Bengaluru");
  const [demoPeanut, setDemoPeanut] = useState(true);

  const formRef = useRef<HTMLFormElement>(null);

  const fail = (e: unknown) => {
    const msg = e instanceof ApiError ? e.message : "Something went wrong. Try again.";
    setStatus(msg);
  };

  const focusFirstError = (errs: Record<string, string>) => {
    const first = Object.keys(errs)[0];
    if (first) formRef.current?.querySelector<HTMLElement>(`#f-${first}`)?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Built in the order the fields appear, so the first error is the first field.
    const errs: Record<string, string> = {};
    if (mode === "signup" && !name.trim()) errs.name = "Write the name Genie should use.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "Write an email address with an @, like you@mail.com.";
    if (password.length < 8) errs.password = "Use a password of 8 characters or more.";
    if (mode === "signup") {
      const b = Number(budget);
      if (!Number.isFinite(b) || b < 50) errs.budget = "Write a budget in rupees, 50 or more.";
      if (!address.trim()) errs.address = "Write the street and area the food goes to.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      setStatus(`${Object.keys(errs).length === 1 ? "One field needs" : `${Object.keys(errs).length} fields need`} a fix.`);
      focusFirstError(errs);
      return;
    }
    setBusy(mode);
    setStatus(mode === "login" ? "Logging in…" : "Creating your account…");
    try {
      const r =
        mode === "login"
          ? await api.login(email.trim(), password)
          : await api.signup({
              email: email.trim(),
              password,
              name: name.trim(),
              city,
              address_line: address.trim(),
              diet,
              allergens,
              budget: Math.round(Number(budget)),
            });
      onAuthed(r.token, r.user);
    } catch (err) {
      fail(err);
    } finally {
      setBusy("");
    }
  };

  const demo = async () => {
    setBusy("demo");
    setDemoStatus("Making a demo profile…");
    try {
      const r = await api.demo({ diet: demoDiet, city: demoCity, budget: 500, allergens: demoPeanut ? ["peanut"] : [] });
      onAuthed(r.token, r.user);
    } catch (err) {
      setDemoStatus(err instanceof ApiError ? err.message : "The demo profile could not be made. Try again.");
    } finally {
      setBusy("");
    }
  };

  const err = (k: string) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `e-${k}` } : {});

  return (
    <div className="auth">
      <a className="skip-link" href="#top">
        Skip to content
      </a>
      <header className="auth__top">
        <span className="brand">
          <Mark /> <span>Twiggy</span>
          <span className="brand__sub">Genie</span>
        </span>
      </header>

      <main className="auth__main" id="top">
        <section className="auth__intro" data-enter>
          <h1 className="auth__h1">
            <span className="enter-line">Food ordering by chat,</span> <span className="enter-line">in six Indian cities</span>
          </h1>
          <p className="auth__lead enter-fade">
            Tell Genie what you want, what it may cost and how soon. It searches Twiggy’s menus, keeps to your diet and allergens,
            and orders only after you reply yes.
          </p>
          <ul className="auth__facts enter-fade">
            <li>120 restaurants and 3,000 dishes</li>
            <li>Every dish checked against your profile</li>
            <li>The same tools for Claude, Cursor and any MCP client</li>
          </ul>
        </section>
        <div className="auth__sample enter-media" data-enter-media>
          <ProductSample />
        </div>

        <section className="auth__panel" aria-labelledby="auth-h">
          <h2 id="auth-h" className="sr-only">
            Log in or sign up
          </h2>

          <div className="authcard authcard--demo">
            <h3 className="authcard__h">Try a demo profile</h3>
            <p className="authcard__p">One click, no email. A fresh test user with the diet and city you pick, a ₹500 budget.</p>
            <div className="demo__row">
              <div className="field">
                <label className="field__label" htmlFor="demo-diet">
                  Diet
                </label>
                <select id="demo-diet" className="input" value={demoDiet} onChange={(e) => setDemoDiet(e.target.value as Diet)}>
                  {(Object.keys(DIET_LABEL) as Diet[]).map((d) => (
                    <option key={d} value={d}>
                      {DIET_LABEL[d]}
                    </option>
                  ))}
                </select>
              </div>
              <CityField id="demo-city" value={demoCity} onChange={setDemoCity} cities={cities} />
            </div>
            <label className="check check--line">
              <input type="checkbox" checked={demoPeanut} onChange={(e) => setDemoPeanut(e.target.checked)} />
              <span>Allergic to peanuts</span>
            </label>
            <button type="button" className="btn btn--primary btn--wide" onClick={demo} disabled={busy !== ""}>
              {busy === "demo" ? "Starting…" : "Start the demo"}
            </button>
            <p className="form__status" role="status">
              {demoStatus}
            </p>
          </div>

          <div className="authcard">
            <div className="tabs" role="tablist" aria-label="Account">
              {(["login", "signup"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  id={`tab-${m}`}
                  aria-selected={mode === m}
                  aria-controls="auth-form"
                  tabIndex={mode === m ? 0 : -1}
                  className={mode === m ? "tabs__tab is-on" : "tabs__tab"}
                  onClick={() => {
                    setMode(m);
                    setErrors({});
                    setStatus("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      const next: Mode = m === "login" ? "signup" : "login";
                      setMode(next);
                      document.getElementById(`tab-${next}`)?.focus();
                    }
                  }}
                >
                  {m === "login" ? "Log in" : "Sign up"}
                </button>
              ))}
            </div>

            <form id="auth-form" role="tabpanel" aria-labelledby={`tab-${mode}`} ref={formRef} onSubmit={submit} noValidate className="form">
              {mode === "signup" && (
                <div className="field">
                  <label className="field__label" htmlFor="f-name">
                    Name
                  </label>
                  <input id="f-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} {...err("name")} />
                  <FieldError id="e-name" msg={errors.name} />
                </div>
              )}
              <div className="field">
                <label className="field__label" htmlFor="f-email">
                  Email
                </label>
                <input id="f-email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} {...err("email")} />
                <FieldError id="e-email" msg={errors.email} />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="f-password">
                  Password{mode === "signup" ? ", 8 characters or more" : ""}
                </label>
                <input
                  id="f-password"
                  className="input"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  {...err("password")}
                />
                <FieldError id="e-password" msg={errors.password} />
              </div>

              {mode === "signup" && (
                <>
                  <div className="form__two">
                    <CityField id="f-city" value={city} onChange={setCity} cities={cities} />
                    <div className="field">
                      <label className="field__label" htmlFor="f-budget">
                        Default budget in ₹
                      </label>
                      <input
                        id="f-budget"
                        className="input"
                        inputMode="numeric"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value.replace(/[^\d]/g, ""))}
                        {...err("budget")}
                      />
                      <FieldError id="e-budget" msg={errors.budget} />
                    </div>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="f-address">
                      Delivery address
                    </label>
                    <input
                      id="f-address"
                      className="input"
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      {...err("address")}
                    />
                    <FieldError id="e-address" msg={errors.address} />
                  </div>
                  <DietField value={diet} onChange={setDiet} name="signup-diet" />
                  <AllergenField value={allergens} onChange={setAllergens} />
                </>
              )}

              <button type="submit" className="btn btn--primary btn--wide" disabled={busy !== ""}>
                {mode === "login" ? (busy === "login" ? "Logging in…" : "Log in to Genie") : busy === "signup" ? "Creating…" : "Create my account"}
              </button>
              <p className="form__status" role="status">
                {status}
              </p>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
