import { allergenLabel, DIET_LABEL } from "../format";
import { ALLERGENS, DIETS, type City, type Diet } from "../types";

export function DietField({ value, onChange, name }: { value: Diet; onChange: (d: Diet) => void; name: string }) {
  return (
    <fieldset className="field">
      <legend className="field__label">Diet</legend>
      <div className="seg" role="radiogroup">
        {DIETS.map((d) => (
          <label key={d} className={value === d ? "seg__opt is-on" : "seg__opt"}>
            <input type="radio" name={name} value={d} checked={value === d} onChange={() => onChange(d)} />
            <span>{DIET_LABEL[d]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AllergenField({ value, onChange }: { value: string[]; onChange: (a: string[]) => void }) {
  return (
    <fieldset className="field">
      <legend className="field__label">Allergens to avoid</legend>
      <div className="checks">
        {ALLERGENS.map((a) => {
          const on = value.includes(a);
          return (
            <label key={a} className={on ? "check is-on" : "check"}>
              <input
                type="checkbox"
                checked={on}
                onChange={() => onChange(on ? value.filter((x) => x !== a) : [...value, a])}
              />
              <span>{allergenLabel(a)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CityField({ id, value, onChange, cities }: { id: string; value: string; onChange: (c: string) => void; cities: City[] }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        City
      </label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {cities.length === 0 && <option value={value}>{value}</option>}
        {cities.map((c) => (
          <option key={c.name} value={c.name}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <p id={id} className="field__error">
      {msg}
    </p>
  ) : null;
}
