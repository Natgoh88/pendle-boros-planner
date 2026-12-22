import NumberField from "./NumberField.jsx";
import { MARKET_FIELDS } from "../fields.js";
import { formatCollateral } from "../format.js";

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * The three choices a hedger actually makes (side, size, collateral), with the market's
 * settings folded away underneath. Collateral gets a slider and quick picks because it is
 * the decision that sets the liquidation risk.
 */
export default function PositionPanel({
  inputs,
  numericInputs,
  errors,
  initialMargin,
  onField,
  onReset,
}) {
  const unit = numericInputs.collateralUnit || "ETH";
  const C = numericInputs.C;
  const hasIM = isNumber(initialMargin) && initialMargin > 0;
  const sliderMax = Math.max(2, hasIM ? initialMargin * 25 : 0, isNumber(C) ? C * 1.25 : 0);
  const picks = hasIM
    ? [
        { label: "Minimum", value: initialMargin },
        { label: "2× min", value: initialMargin * 2 },
        { label: "5× min", value: initialMargin * 5 },
        { label: "1 " + unit, value: 1 },
      ]
    : [];
  const marketErrors = MARKET_FIELDS.filter((name) => errors[name]);

  return (
    <aside className="panel inputs" aria-labelledby="position-heading">
      <div className="panel-head">
        <h2 id="position-heading">Your position</h2>
        <button type="button" className="link-button" onClick={onReset}>
          Reset
        </button>
      </div>

      <fieldset className="segmented">
        <legend>Side</legend>
        {[
          { value: "short", title: "Short YU", sub: "Lock in the fixed rate" },
          { value: "long", title: "Long YU", sub: "Bet funding goes up" },
        ].map((opt) => (
          <label
            key={opt.value}
            className={inputs.side === opt.value ? "segment is-active" : "segment"}
          >
            <input
              type="radio"
              name="side"
              value={opt.value}
              checked={inputs.side === opt.value}
              onChange={() => onField("side", opt.value)}
            />
            <span className="segment-title">{opt.title}</span>
            <span className="segment-sub">{opt.sub}</span>
          </label>
        ))}
      </fieldset>

      <NumberField name="N" value={inputs.N} error={errors.N} unit={unit} onChange={onField} />

      <div className="collateral">
        <NumberField name="C" value={inputs.C} error={errors.C} unit={unit} onChange={onField} />
        <input
          className="range"
          type="range"
          min="0"
          max={sliderMax}
          step="0.001"
          value={isNumber(C) ? C : 0}
          onChange={(e) => onField("C", Number(e.target.value))}
          aria-label="Collateral slider"
        />
        {hasIM && (
          <>
            <div className="picks" role="group" aria-label="Quick collateral amounts">
              {picks.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={
                    isNumber(C) && Math.abs(C - Math.ceil(p.value * 1e5) / 1e5) < 1e-9
                      ? "pick is-active"
                      : "pick"
                  }
                  // Round up so "Minimum" never lands a hair below the real minimum.
                  onClick={() => onField("C", Math.ceil(p.value * 1e5) / 1e5)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <p className="field-hint">
              Minimum to open: <span className="num">{formatCollateral(initialMargin, unit)}</span>
            </p>
          </>
        )}
      </div>

      {marketErrors.length > 0 && (
        <p className="field-error" role="alert">
          Some market assumptions need changing.
        </p>
      )}
      <details className="advanced" open={marketErrors.length > 0 || undefined}>
        <summary>
          Market assumptions
          <span className="advanced-count">{MARKET_FIELDS.length}</span>
        </summary>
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
