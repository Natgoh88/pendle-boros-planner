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

  return (
    <section className="card">
      <h2>Inputs</h2>
      <div className="preset-controls">
        <button type="button" onClick={onLoadWorkedExample}>
          Load worked example
        </button>
        {scenarios?.length > 0 && (
          <select
            aria-label="Saved scenario"
            value={selectedScenarioId || ""}
            onChange={(e) => onSelectScenario?.(e.target.value)}
          >
            <option value="">Choose a saved scenario</option>
            {scenarios.map((item) => (
              <option key={item.id} value={item.id}>
                {item.data?.name || item.id}
              </option>
            ))}
          </select>
        )}
      </div>

      {scenarioData && (
        <p className="preset-note">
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
          Assumed values: sigmaD is 0.01 and fL is 0, outside the spec worked example.
        </p>
      )}

      <div className="input-group">
        <label htmlFor="side">Side</label>
        <select id="side" name="side" value={inputs.side} onChange={handleFieldChange}>
          <option value="short">Short (Pay floating, receive fixed)</option>
          <option value="long">Long (Pay fixed, receive floating)</option>
        </select>
        <small className="tooltip">
          Long pays fixed and receives floating; short receives fixed and pays floating.
        </small>
      </div>

      <div className="input-group">
        <label htmlFor="N">Notional (N) [YU]</label>
        <input
          id="N"
          name="N"
          type="number"
          step="1"
          value={getDisplayValue("N", inputs, drafts)}
          onChange={handleFieldChange}
          onBlur={handleFieldBlur}
          aria-invalid={Boolean(errors.N)}
          aria-describedby={errors.N ? "N-error" : undefined}
        />
        <FieldError name="N" errors={errors} />
        <small className="tooltip">
          Size of the position in Yield Units (1 YU = funding on 1 unit of collateral).
        </small>
      </div>

      <div className="input-group">
        <label htmlFor="rFix">Entry implied APR (fixed rate) [%]</label>
        <input
          id="rFix"
          name="rFix"
          type="number"
          step="0.5"
          value={getDisplayValue("rFix", inputs, drafts)}
          onChange={handleFieldChange}
          onBlur={handleFieldBlur}
          aria-invalid={Boolean(errors.rFix)}
          aria-describedby={errors.rFix ? "rFix-error" : undefined}
        />
        <FieldError name="rFix" errors={errors} />
        <small className="tooltip">
          Fixed annualised rate locked in when opening the Boros position (enter in %, e.g. 6 for
          6.00%).
        </small>
      </div>

      <div className="input-group">
        <label htmlFor="C">Current balance (C) [ETH]</label>
        <input
          id="C"
          name="C"
          type="number"
          step="0.1"
          value={getDisplayValue("C", inputs, drafts)}
          onChange={handleFieldChange}
          onBlur={handleFieldBlur}
          aria-invalid={Boolean(errors.C)}
          aria-describedby={errors.C ? "C-error" : undefined}
        />
        <FieldError name="C" errors={errors} />
        <small className="tooltip">
          Current balance backing the position and absorbing mark-to-market swings.
        </small>
      </div>

      <div className="input-group">
        <label htmlFor="T">Days to maturity at entry (T) [days]</label>
        <input
          id="T"
          name="T"
          type="number"
          step="1"
          value={getDisplayValue("T", inputs, drafts)}
          onChange={handleFieldChange}
          onBlur={handleFieldBlur}
          aria-invalid={Boolean(errors.T)}
          aria-describedby={errors.T ? "T-error" : undefined}
        />
        <FieldError name="T" errors={errors} />
        <small className="tooltip">Total days remaining until the contract matures at entry.</small>
      </div>
      {hiddenError && (
        <p className="field-error" role="alert">
          Some fields in Market &amp; Fee Parameters need changing.
        </p>
      )}
      <details style={{ marginTop: "1rem" }}>
        <summary style={{ cursor: "pointer", fontWeight: "600" }}>
          Market &amp; Fee Parameters
        </summary>

        <div className="input-group" style={{ marginTop: "0.75rem" }}>
          <label htmlFor="rMark">Mark rate now (rMark) [%]</label>
          <input
            id="rMark"
            name="rMark"
            type="number"
            step="0.5"
            value={getDisplayValue("rMark", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.rMark)}
            aria-describedby={errors.rMark ? "rMark-error" : undefined}
          />
          <FieldError name="rMark" errors={errors} />
          <small className="tooltip">
            Current TWAP implied APR used by Boros to calculate unrealised P&amp;L and margin (%).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="TRem">Days to maturity now (TRem) [days]</label>
          <input
            id="TRem"
            name="TRem"
            type="number"
            step="1"
            value={getDisplayValue("TRem", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.TRem)}
            aria-describedby={errors.TRem ? "TRem-error" : undefined}
          />
          <FieldError name="TRem" errors={errors} />
          <small className="tooltip">
            Remaining days to maturity at the time of evaluation or rate shock.
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="h">Settlement interval (h) [hours]</label>
          <input
            id="h"
            name="h"
            type="number"
            step="1"
            value={getDisplayValue("h", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.h)}
            aria-describedby={errors.h ? "h-error" : undefined}
          />
          <FieldError name="h" errors={errors} />
          <small className="tooltip">
            How often floating vs. fixed funding payments settle (e.g. 8 for Binance).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="fIM">Initial margin factor (fIM) [multiplier]</label>
          <input
            id="fIM"
            name="fIM"
            type="number"
            step="0.1"
            value={getDisplayValue("fIM", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.fIM)}
            aria-describedby={errors.fIM ? "fIM-error" : undefined}
          />
          <FieldError name="fIM" errors={errors} />
          <small className="tooltip">
            Multiplier applied to notional, time, and rate floors to set initial margin.
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="fMM">Maintenance margin factor (fMM) [multiplier]</label>
          <input
            id="fMM"
            name="fMM"
            type="number"
            step="0.01"
            value={getDisplayValue("fMM", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.fMM)}
            aria-describedby={errors.fMM ? "fMM-error" : undefined}
          />
          <FieldError name="fMM" errors={errors} />
          <small className="tooltip">
            Minimum margin multiplier required before liquidation is triggered.
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="rFloor">Rate floor (rFloor) [%]</label>
          <input
            id="rFloor"
            name="rFloor"
            type="number"
            step="1"
            value={getDisplayValue("rFloor", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.rFloor)}
            aria-describedby={errors.rFloor ? "rFloor-error" : undefined}
          />
          <FieldError name="rFloor" errors={errors} />
          <small className="tooltip">
            Minimum rate floor used in Boros margin calculations when implied APR is low (%).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="tFloor">Time floor (tFloor) [days]</label>
          <input
            id="tFloor"
            name="tFloor"
            type="number"
            step="1"
            value={getDisplayValue("tFloor", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.tFloor)}
            aria-describedby={errors.tFloor ? "tFloor-error" : undefined}
          />
          <FieldError name="tFloor" errors={errors} />
          <small className="tooltip">
            Minimum days-to-maturity floor used in margin calculations near expiry.
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="sigmaD">Daily volatility (sigmaD) [%/day]</label>
          <input
            id="sigmaD"
            name="sigmaD"
            type="number"
            step="0.1"
            value={getDisplayValue("sigmaD", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.sigmaD)}
            aria-describedby={errors.sigmaD ? "sigmaD-error" : undefined}
          />
          <FieldError name="sigmaD" errors={errors} />
          <small className="tooltip">
            7-day average of daily implied APR range used to estimate typical daily P&amp;L swing
            (%).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="fT">Taker fee rate (fT) [%/year]</label>
          <input
            id="fT"
            name="fT"
            type="number"
            step="0.01"
            value={getDisplayValue("fT", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.fT)}
            aria-describedby={errors.fT ? "fT-error" : undefined}
          />
          <FieldError name="fT" errors={errors} />
          <small className="tooltip">
            Annualised trading fee scaled by time to maturity upon opening (%).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="fS">Settlement fee rate (fS) [%/year]</label>
          <input
            id="fS"
            name="fS"
            type="number"
            step="0.05"
            value={getDisplayValue("fS", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.fS)}
            aria-describedby={errors.fS ? "fS-error" : undefined}
          />
          <FieldError name="fS" errors={errors} />
          <small className="tooltip">
            Ongoing fee rate charged across each settlement period (%).
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="E">Entrance fee (E) [collateral units]</label>
          <input
            id="E"
            name="E"
            type="number"
            step="0.00001"
            value={getDisplayValue("E", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.E)}
            aria-describedby={errors.E ? "E-error" : undefined}
          />
          <FieldError name="E" errors={errors} />
          <small className="tooltip">
            Flat one-time protocol fee charged in collateral units at entry.
          </small>
        </div>

        <div className="input-group">
          <label htmlFor="fL">Liquidation fee (fL)</label>
          <input
            id="fL"
            name="fL"
            type="number"
            step="0.01"
            value={getDisplayValue("fL", inputs, drafts)}
            onChange={handleFieldChange}
            onBlur={handleFieldBlur}
            aria-invalid={Boolean(errors.fL)}
            aria-describedby={errors.fL ? "fL-error" : undefined}
          />
          <FieldError name="fL" errors={errors} />
          <small className="tooltip">Liquidation fee parameter (value TODO per spec).</small>
        </div>
      </details>
    </section>
  );
}
