import { useState } from "react";

const RATE_FIELDS = new Set(["rFix", "rMark", "rFloor", "fT", "fS", "sigmaD"]);
const HIDDEN_FIELDS = [
  "rMark",
  "TRem",
  "h",
  "fIM",
  "fMM",
  "rFloor",
  "tFloor",
  "sigmaD",
  "fT",
  "fS",
  "E",
  "fL",
];

// One entry per numeric input. Units: "%" fields are typed as percentages and stored as decimals.
const FIELDS = [
  {
    name: "N",
    label: "Notional",
    symbol: "N",
    unit: "YU",
    step: "1",
    group: "position",
    hint: "Size of the position in Yield Units. 1 YU is the funding on 1 unit of collateral.",
  },
  {
    name: "rFix",
    label: "Entry implied APR",
    symbol: "rFix",
    unit: "%",
    step: "0.5",
    group: "position",
    hint: "The fixed rate locked in when the position opens. Type 6 for 6.00%.",
  },
  {
    name: "C",
    label: "Collateral balance",
    symbol: "C",
    unit: "collateral",
    step: "0.1",
    group: "position",
    hint: "Collateral backing the position. It absorbs mark-to-market swings.",
  },
  {
    name: "T",
    label: "Days to maturity at entry",
    symbol: "T",
    unit: "days",
    step: "1",
    group: "position",
    hint: "Days from opening the position to maturity.",
  },
  {
    name: "rMark",
    label: "Mark rate now",
    symbol: "rMark",
    unit: "%",
    step: "0.5",
    group: "market",
    hint: "Recent average of traded rates. Boros uses it for unrealised P&L and margin.",
  },
  {
    name: "TRem",
    label: "Days to maturity now",
    symbol: "TRem",
    unit: "days",
    step: "1",
    group: "market",
    hint: "Days left at the moment you are checking, for example after a rate shock.",
  },
  {
    name: "h",
    label: "Settlement interval",
    symbol: "h",
    unit: "hours",
    step: "1",
    group: "market",
    hint: "How often fixed and floating payments settle. 8 hours for Binance.",
  },
  {
    name: "fIM",
    label: "Initial margin factor",
    symbol: "fIM",
    unit: "×",
    step: "0.1",
    group: "market",
    hint: "Multiplier that sets the margin needed to open.",
  },
  {
    name: "fMM",
    label: "Maintenance margin factor",
    symbol: "fMM",
    unit: "×",
    step: "0.01",
    group: "market",
    hint: "Multiplier for the margin you must keep. Below it, you can be liquidated.",
  },
  {
    name: "rFloor",
    label: "Rate floor",
    symbol: "rFloor",
    unit: "%",
    step: "1",
    group: "market",
    hint: "Margin uses at least this rate, even when the mark rate is lower.",
  },
  {
    name: "tFloor",
    label: "Time floor",
    symbol: "tFloor",
    unit: "days",
    step: "1",
    group: "market",
    hint: "Margin uses at least this many days, even close to maturity.",
  },
  {
    name: "sigmaD",
    label: "Daily volatility",
    symbol: "σd",
    unit: "%/day",
    step: "0.1",
    group: "market",
    hint: "7-day average of the daily implied APR range. Sets the typical daily swing.",
  },
  {
    name: "fT",
    label: "Taker fee",
    symbol: "fT",
    unit: "%/yr",
    step: "0.01",
    group: "market",
    hint: "Charged on opening, scaled by time to maturity.",
  },
  {
    name: "fS",
    label: "Settlement fee",
    symbol: "fS",
    unit: "%/yr",
    step: "0.05",
    group: "market",
    hint: "Charged on every settlement, on both sides.",
  },
  {
    name: "E",
    label: "Entrance fee",
    symbol: "E",
    unit: "collateral",
    step: "0.00001",
    group: "market",
    hint: "One-off fee the first time you trade a market.",
  },
  {
    name: "fL",
    label: "Liquidation fee",
    symbol: "fL",
    unit: "dec/yr",
    step: "0.01",
    group: "market",
    hint: "Boros does not publish this rate, so it is left at 0 and shown as not included.",
  },
];

function toPercentString(val) {
  if (val === "" || val === null || val === undefined) return "";
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return Number((num * 100).toFixed(2)).toString();
}

function getDisplayValue(field, inputs, drafts) {
  if (drafts[field] !== undefined) {
    return drafts[field];
  }
  const val = inputs[field];
  if (val === "" || val === null || val === undefined) {
    return "";
  }
  return RATE_FIELDS.has(field) ? toPercentString(val) : String(val);
}

function buildDraftMap(inputs) {
  const map = {};
  for (const [key, val] of Object.entries(inputs)) {
    if (RATE_FIELDS.has(key)) {
      map[key] = toPercentString(val);
    } else if (val === "" || val === null || val === undefined) {
      map[key] = "";
    } else {
      map[key] = String(val);
    }
  }
  return map;
}

function FieldError({ name, errors }) {
  if (!errors[name]) return null;
  return (
    <small id={`${name}-error`} className="field-error" role="alert">
      {errors[name]}
    </small>
  );
}

export default function InputsForm({
  inputs,
  errors = {},
  onChange,
  onLoadWorkedExample,
  scenarios,
  selectedScenarioId,
  onSelectScenario,
}) {
  const [drafts, setDrafts] = useState(() => buildDraftMap(inputs));

  const handleFieldBlur = (e) => {
    const { name } = e.target;
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleFieldChange = (e) => {
    const { name, value, type } = e.target;

    if (type !== "number") {
      onChange(e);
      return;
    }

    setDrafts((prev) => ({ ...prev, [name]: value }));

    if (value === "" || value === "-" || value === "." || value === "-.") {
      onChange({
        target: {
          name,
          value: "",
          type: "number",
        },
      });
      return;
    }

    const parsed = parseFloat(value);
    if (!Number.isNaN(parsed)) {
      const storedValue = RATE_FIELDS.has(name) ? parsed / 100 : parsed;
      onChange({
        target: {
          name,
          value: storedValue,
          type: "number",
        },
      });
    }
  };

  const selectedScenario = scenarios?.find((item) => item.id === selectedScenarioId) || null;
  const scenarioData = selectedScenario?.data || null;
  const hasScalarFundingRate = typeof scenarioData?.inputs?.rFloat === "number";
  const fundingRatePercent = hasScalarFundingRate
    ? `${Number((scenarioData.inputs.rFloat * 100).toFixed(2))}%`
    : null;
  const hiddenError = HIDDEN_FIELDS.some((name) => errors[name]);
  const unit = inputs.collateralUnit || "ETH";
  const position = FIELDS.filter((field) => field.group === "position");
  const market = FIELDS.filter((field) => field.group === "market");

  const renderField = (field) => {
    const invalid = Boolean(errors[field.name]);
    const describedBy = [invalid ? `${field.name}-error` : null, `${field.name}-hint`]
      .filter(Boolean)
      .join(" ");
    return (
      <div className="field" key={field.name}>
        <div className="field-label">
          <label htmlFor={field.name}>{field.label}</label>
          <span className="field-symbol">{field.symbol}</span>
        </div>
        <div className={invalid ? "control is-invalid" : "control"}>
          <input
            id={field.name}
            name={field.name}
            type="number"
            inputMode="decimal"
            step={field.step}
            value={getDisplayValue(field.name, inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={invalid}
            aria-describedby={describedBy}
          />
          <span className="control-unit">{field.unit === "collateral" ? unit : field.unit}</span>
        </div>
        <FieldError name={field.name} errors={errors} />
        <p className="field-hint" id={`${field.name}-hint`}>
          {field.hint}
        </p>
      </div>
    );
  };

  return (
    <aside className="panel inputs" aria-labelledby="inputs-heading">
      <div className="panel-head">
        <h2 id="inputs-heading">Position</h2>
        <button type="button" className="link-button" onClick={onLoadWorkedExample}>
          Reset to worked example
        </button>
      </div>

      {scenarios?.length > 0 && (
        <div className="field">
          <div className="field-label">
            <label htmlFor="preset">Preset</label>
          </div>
          <select
            id="preset"
            className="select"
            value={selectedScenarioId || ""}
            onChange={(e) => onSelectScenario?.(e.target.value)}
          >
            <option value="">Worked example (spec, illustrative)</option>
            {scenarios.map((item) => (
              <option key={item.id} value={item.id}>
                {item.data?.name || item.id}
              </option>
            ))}
          </select>
        </div>
      )}

      {scenarioData && (
        <p className="preset-note">
          <span
            className={scenarioData.dataKind === "observed" ? "tag tag-observed" : "tag"}
            aria-hidden="true"
          >
            {scenarioData.dataKind === "observed" ? "Observed" : "Illustrative"}
          </span>
          {scenarioData.description}
          {fundingRatePercent !== null
            ? scenarioData.dataKind === "observed"
              ? ` Funding at the snapshot: ${fundingRatePercent}.`
              : ` Illustrative funding rate: ${fundingRatePercent}.`
            : ""}
        </p>
      )}
      {!selectedScenarioId && Number(inputs.sigmaD) === 0.01 && Number(inputs.fL) === 0 && (
        <p className="preset-note">
          Daily volatility (1.00%) and the liquidation fee (0) are assumed here. They are not part
          of the spec&apos;s worked example.
        </p>
      )}

      <fieldset className="segmented">
        <legend>Side</legend>
        <label className={inputs.side === "short" ? "segment is-active" : "segment"}>
          <input
            type="radio"
            name="side"
            value="short"
            checked={inputs.side === "short"}
            onChange={handleFieldChange}
          />
          <span className="segment-title">Short YU</span>
          <span className="segment-sub">Receive fixed, pay floating</span>
        </label>
        <label className={inputs.side === "long" ? "segment is-active" : "segment"}>
          <input
            type="radio"
            name="side"
            value="long"
            checked={inputs.side === "long"}
            onChange={handleFieldChange}
          />
          <span className="segment-title">Long YU</span>
          <span className="segment-sub">Pay fixed, receive floating</span>
        </label>
      </fieldset>

      <div className="field-grid">{position.map(renderField)}</div>

      {hiddenError && (
        <p className="field-error" role="alert">
          Some market and fee settings need changing.
        </p>
      )}
      <details className="advanced" open={hiddenError || undefined}>
        <summary>
          Market &amp; fee settings
          <span className="advanced-count">{market.length}</span>
        </summary>
        <div className="field-grid">{market.map(renderField)}</div>
      </details>
    </aside>
  );
}
