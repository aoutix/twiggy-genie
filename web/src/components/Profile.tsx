import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import type { City, Diet, User } from "../types";
import { AllergenField, CityField, DietField, FieldError } from "./ProfileFields";

export function Profile({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const [cities, setCities] = useState<City[]>([]);
  const [name, setName] = useState(user.name ?? "");
  const [address, setAddress] = useState(user.address_line ?? "");
  const [city, setCity] = useState(user.city);
  const [diet, setDiet] = useState<Diet>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [budget, setBudget] = useState(String(user.budget));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.cities().then((r) => setCities(r.cities)).catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!address.trim()) errs.address = "Write the street and area the food goes to.";
    const b = Number(budget);
    if (!Number.isFinite(b) || b < 50) errs.budget = "Write a budget in rupees, 50 or more.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      setStatus(`${Object.keys(errs).length === 1 ? "One field needs" : "Two fields need"} a fix.`);
      document.getElementById(`p-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    setStatus("Saving…");
    try {
      const body: Partial<User> = { address_line: address.trim(), diet, allergens, budget: Math.round(b) };
      if (name.trim()) body.name = name.trim();
      if (city !== user.city) {
        body.city = city;
      }
      const r = await api.updateMe(body);
      onSaved(r.user);
      setStatus("Profile saved. Genie uses it from your next message.");
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : "Saving failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const err = (k: string) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `pe-${k}` } : {});

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__h">Your profile</h1>
        <p className="page__lead">
          Genie checks every dish against these settings in code before it reaches your cart. The diet and allergens here are hard
          rules; a message in the chat can add to them but never remove them.
        </p>
      </header>

      <form className="form form--page" onSubmit={submit} noValidate>
        <div className="form__two">
          <div className="field">
            <label className="field__label" htmlFor="p-name">
              Name
            </label>
            <input id="p-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="p-email">
              Email
            </label>
            <input id="p-email" className="input" value={user.email ?? "Demo profile, no email"} readOnly aria-readonly="true" />
          </div>
        </div>
        <div className="form__two">
          <CityField id="p-city" value={city} onChange={setCity} cities={cities} />
          <div className="field">
            <label className="field__label" htmlFor="p-budget">
              Default budget in ₹
            </label>
            <input
              id="p-budget"
              className="input"
              inputMode="numeric"
              value={budget}
              onChange={(e) => setBudget(e.target.value.replace(/[^\d]/g, ""))}
              {...err("budget")}
            />
            <FieldError id="pe-budget" msg={errors.budget} />
          </div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="p-address">
            Delivery address
          </label>
          <input id="p-address" className="input" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} {...err("address")} />
          <FieldError id="pe-address" msg={errors.address} />
        </div>
        <DietField value={diet} onChange={setDiet} name="profile-diet" />
        <AllergenField value={allergens} onChange={setAllergens} />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            Save my profile
          </button>
        </div>
        <p className="form__status" role="status">
          {status}
        </p>
      </form>
    </div>
  );
}
