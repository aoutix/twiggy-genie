import { useEffect, useRef, useState } from "react";
import { Icon } from "../icons";
import type { VegType } from "../types";

const VEG_WORD: Record<VegType, string> = { veg: "Vegetarian", egg: "Contains egg", nonveg: "Non-vegetarian" };

/** The Indian food mark: a square with a dot (veg) or a triangle (non-veg); egg in amber. */
export function VegMark({ type }: { type: VegType }) {
  return (
    <span className={`vegmark vegmark--${type}`} role="img" aria-label={VEG_WORD[type]} title={VEG_WORD[type]}>
      {type === "nonveg" ? (
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M5 2 8.4 7.8H1.6z" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <circle cx="5" cy="5" r="2.6" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}

export function Spice({ level }: { level: number }) {
  const n = Math.max(0, Math.min(5, Math.round(level)));
  return (
    <span className="spice" role="img" aria-label={`Spice ${n} of 5`} title={`Spice ${n} of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < n ? "spice__dot is-on" : "spice__dot"} />
      ))}
    </span>
  );
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(t.current), []);
  return (
    <button
      type="button"
      className="ctl"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = value;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        window.clearTimeout(t.current);
        t.current = window.setTimeout(() => setCopied(false), 1800);
      }}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
    >
      <Icon name={copied ? "check" : "copy"} size={16} />
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="spinner" role={label ? "status" : undefined} aria-label={label}>
      <Icon name="loader" size={16} />
    </span>
  );
}
