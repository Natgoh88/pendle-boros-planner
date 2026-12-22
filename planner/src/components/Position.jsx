import NumberField from "./NumberField.jsx";
import Term from "./Term.jsx";
import { MARKET_FIELDS } from "../fields.js";
import { isNumber } from "../model.js";
import { formatPercent } from "../format.js";

const SIDES = [
  { value: "short", title: "Fix my rate", sub: "Short YU" },
  { value: "long", title: "Bet on funding", sub: "Long YU" },
];

/**
 * Everything you can set, in one sidebar: the position first, then the market it is priced on.
 * Collateral has quick picks but no slider, because it has no upper limit.
 */
export default function Position({
  inputs,
  numericInputs: n,
  errors,
  initialMargin,
  markets,
  marketId,
  edited,
  onSelectMarket,
  onField,
  onReset,
  onExplain,
}) {
  const unit = n.collateralUnit;
  const market = markets.find((m) => m.id === marketId) ?? markets[0];
  const hasIM = isNumber(initialMargin) && initialMargin > 0;
  // Round up so "Minimum" never lands a hair below the real minimum.
  const up = (v) => Math.ceil(v * 1e5) / 1e5;
  const picks = hasIM
    ? [
        { label: "Minimum", value: up(initialMargin) },
        { label: "2×", value: up(initialMargin * 2) },
        { label: "5×", value: up(initialMargin * 5) },
        { label: `1 ${unit}`, value: 1 },
      ]
    : [];
  const marketErrors = MARKET_FIELDS.filter((name) => errors[name]);

  const facts = [
    {
      term: "Quoted rate",
      def: "The implied APR: the fixed rate this market is trading at, before fees.",
      value: formatPercent(n.rFix),
    },
    {
      term: "Funding estimate",
      def: "The exchange's live estimate of the perp's funding rate at the snapshot, as a yearly rate. This is the changing income you swap away.",
      value: formatPercent(n.rFloat),
    },
    { term: "Time left", value: `${n.T} days` },
    market.maturity && !edited && { term: "Matures", value: market.maturity },
    {
      term: "Settles",
      def: "How often Boros pays the difference between the fixed and floating rates.",
      value: `every ${n.h} hours`,
    },
    isNumber(market.openInterest) && {
      term: "Open interest",
      def: "The size of all open positions in this market. Small numbers mean a thin market.",
      value: `${market.openInterest} ETH`,
    },
    isNumber(market.volume24h) && {
      term: "Traded that day",
      def: "Volume in the 24 hours before the snapshot.",
      value: `${market.volume24h} ETH`,
    },
  ].filter(Boolean);

  return (
    <aside className="position" aria-label="Inputs">
      <section aria-labelledby="position-heading">
        <div className="block-head">
          <h2 id="position-heading">Your position</h2>
          <button type="button" className="text-button" onClick={onReset}>
            Reset
          </button>
        </div>
        <p className="alex">
          Set up as Alex, who holds 10 ETH, shorts the perp and wants the funding fixed.{" "}
          <button type="button" className="text-button" onClick={onExplain}>
            How it works
          </button>
        </p>

        <fieldset className="sides">
          <legend className="sr-only">Side</legend>
          {SIDES.map((opt) => (
            <label
              key={opt.value}
              className={inputs.side === opt.value ? "side is-active" : "side"}
            >
              <input
                type="radio"
                name="side"
                value={opt.value}
                checked={inputs.side === opt.value}
                onChange={() => onField("side", opt.value)}
              />
              <span className="side-title">{opt.title}</span>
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
                aria-pressed={Math.abs(n.C - p.value) < 1e-9}
                onClick={() => onField("C", p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="market-heading">
        <h2 id="market-heading">Market</h2>
        <div className="switch" role="group" aria-label="Choose the data">
          {markets.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m.id === marketId}
              onClick={() => onSelectMarket(m.id)}
            >
              {m.short}
            </button>
          ))}
        </div>
        <p className="market-source">
          {market.pair} on {market.venue}
          {market.marketNumber && `, Boros market ${market.marketNumber}`}.{" "}
          {edited
            ? "Edited by you."
            : market.observed
              ? "Seen on 13 Dec 2026, 14:32 UTC."
              : "Made-up inputs from the spec."}
        </p>
        <dl className="rows">
          {facts.map((f) => (
            <div key={f.term}>
              <dt>{f.def ? <Term def={f.def}>{f.term}</Term> : f.term}</dt>
              <dd className="num">{f.value}</dd>
            </div>
          ))}
        </dl>
        {marketErrors.length > 0 && (
          <p className="field-error" role="alert">
            Some market settings need changing.
          </p>
        )}
        <details className="advanced">
          <summary>Change market settings</summary>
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
      </section>
    </aside>
  );
}
