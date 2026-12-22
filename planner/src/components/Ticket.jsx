import NumberField from "./NumberField.jsx";
import Term from "./Term.jsx";
import { MARKET_FIELDS } from "../fields.js";
import { isNumber } from "../model.js";
import { formatCollateral, formatPercent } from "../format.js";

const pct = (v) => (isNumber(v) ? formatPercent(v) : "--");

function Arrow({ up }) {
  return (
    <svg viewBox="0 0 20 12" aria-hidden="true" className="arrow">
      <path d={up ? "M1 10 7 5l4 3 7-6M13 2h5v5" : "M1 2l6 5 4-3 7 6M13 10h5V5"} />
    </svg>
  );
}

/**
 * The order ticket: side, size and collateral, what they lock in, and the market's settings
 * folded away. Collateral has quick picks but no slider, because it has no upper limit.
 */
export default function Ticket({
  inputs,
  numericInputs,
  errors,
  results,
  breakEven,
  canOpen,
  copied,
  onCopyLink,
  onField,
  onReset,
}) {
  const unit = numericInputs.collateralUnit;
  const { C, E, rFix } = numericInputs;
  const short = inputs.side !== "long";
  const im = results.initialMargin;
  const hasIM = isNumber(im) && im > 0;
  // Round up so "Min" never lands a hair below the real minimum.
  const up = (v) => Math.ceil(v * 1e5) / 1e5;
  const picks = hasIM
    ? [
        { label: "Min", value: up(im) },
        { label: "2× min", value: up(im * 2) },
        { label: "5× min", value: up(im * 5) },
        { label: `1 ${unit}`, value: 1 },
      ]
    : [];
  const fees =
    isNumber(results.takerFee) && isNumber(results.settlementFees)
      ? results.takerFee + results.settlementFees + E
      : null;
  const marketErrors = MARKET_FIELDS.filter((name) => errors[name]);
  const liq = results.liquidationRate;

  const rows = [
    short && {
      label: "Net over the term",
      value: isNumber(results.netLockedIn) ? formatCollateral(results.netLockedIn, unit) : "--",
    },
    {
      label: "Liquidation rate",
      def: "The Boros rate where your collateral no longer covers the maintenance margin, if nothing else changes.",
      value: pct(liq),
      tone: isNumber(liq) ? "is-negative" : "",
    },
    {
      label: "Margin to open",
      def: "The least collateral Boros needs before you can open this position.",
      value: hasIM ? formatCollateral(im, unit) : "--",
    },
    {
      label: "Boros fees",
      def: "Taker fee, settlement fees and the entrance fee, over the whole term.",
      value: isNumber(fees) ? formatCollateral(fees, unit) : "--",
    },
  ].filter(Boolean);

  return (
    <aside className="ticket" aria-labelledby="ticket-heading">
      <div className="block-head">
        <h2 id="ticket-heading">Your position</h2>
        <button type="button" className="text-button" onClick={onReset}>
          Reset
        </button>
      </div>

      <fieldset className="sides">
        <legend className="sr-only">Side</legend>
        {[
          { value: "short", title: "Short rates", sub: "Receive fixed, pay funding" },
          { value: "long", title: "Long rates", sub: "Pay fixed, receive funding" },
        ].map((opt) => (
          <label key={opt.value} className={inputs.side === opt.value ? "side is-active" : "side"}>
            <input
              type="radio"
              name="side"
              value={opt.value}
              checked={inputs.side === opt.value}
              onChange={() => onField("side", opt.value)}
            />
            <span className="side-title">
              {opt.title}
              <Arrow up={opt.value === "long"} />
            </span>
            <span className="side-sub">{opt.sub}</span>
          </label>
        ))}
      </fieldset>

      <NumberField name="N" value={inputs.N} error={errors.N} unit={unit} onChange={onField} />
      <NumberField name="C" value={inputs.C} error={errors.C} unit={unit} onChange={onField} />
      {hasIM && (
        <div className="picks" role="group" aria-label="Quick collateral amounts">
          {picks.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={Math.abs(C - p.value) < 1e-9}
              onClick={() => onField("C", p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      <div className="result">
        <p className="result-label">{short ? "You lock in, after fees" : "Break-even funding"}</p>
        <p className="result-value num">{pct(short ? results.effectiveFixedRate : breakEven)}</p>
        <p className="result-note">
          {short
            ? `a year, against ${pct(rFix)} quoted`
            : "a year, on average, to come out ahead after fees"}
        </p>
      </div>
      <dl className="rows">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.def ? <Term def={r.def}>{r.label}</Term> : r.label}</dt>
            <dd className={`num ${r.tone ?? ""}`}>{r.value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="primary" onClick={onCopyLink} disabled={!canOpen}>
        <span aria-live="polite">{copied ? "Link copied" : "Copy link to this position"}</span>
      </button>

      {marketErrors.length > 0 && (
        <p className="field-error" role="alert">
          Some market settings need changing.
        </p>
      )}
      <details className="advanced">
        <summary>Market settings</summary>
        <p className="advanced-note">
          Filled in from the selected market. Change them to test other conditions.
        </p>
        {MARKET_FIELDS.map((name) => (
          <NumberField
            key={name}
            name={name}
            value={inputs[name]}
            error={errors[name]}
            unit={unit}
            onChange={onField}
          />
        ))}
      </details>
    </aside>
  );
}
