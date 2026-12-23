import { useState } from "react";
import { FIELDS, RATE_FIELDS } from "../fields.js";

function toDisplay(name, value) {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return RATE_FIELDS.has(name) ? String(Number((num * 100).toFixed(4))) : String(value);
}

/**
 * One numeric input with its label, unit, hint and error.
 * While typing, the raw text is kept as a draft so "0." or "-" don't get rewritten.
 * Rate fields are typed as percentages and stored as decimals.
 */
export default function NumberField({ name, value, error, unit, onChange }) {
  const field = FIELDS[name];
  const [draft, setDraft] = useState(null);
  const invalid = Boolean(error);
  const describedBy = [invalid ? `${name}-error` : null, field.hint ? `${name}-hint` : null]
    .filter(Boolean)
    .join(" ");

  const handleChange = (e) => {
    const text = e.target.value;
    setDraft(text);
    if (text === "" || text === "-" || text === "." || text === "-.") {
      onChange(name, "");
      return;
    }
    const parsed = parseFloat(text);
    if (!Number.isNaN(parsed)) {
      // toPrecision drops the float noise in 3.76 / 100, which would count as a changed rate.
      onChange(name, RATE_FIELDS.has(name) ? Number((parsed / 100).toPrecision(12)) : parsed);
    }
  };

  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={name}>{field.label}</label>
      </div>
      <div className={invalid ? "control is-invalid" : "control"}>
        <input
          id={name}
          name={name}
          type="number"
          inputMode="decimal"
          step={field.step}
          value={draft ?? toDisplay(name, value)}
          onChange={handleChange}
          onBlur={() => setDraft(null)}
          aria-invalid={invalid}
          aria-describedby={describedBy || undefined}
        />
        <span className="control-unit">{field.unit === "collateral" ? unit : field.unit}</span>
      </div>
      {invalid && (
        <p id={`${name}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
      {field.hint && (
        <p className="field-hint" id={`${name}-hint`}>
          {field.hint}
        </p>
      )}
    </div>
  );
}
