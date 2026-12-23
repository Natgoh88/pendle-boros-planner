import Term from "./Term.jsx";
import { formatPercent } from "../format.js";

/**
 * Market header in the style of a trading screen: which market, its key rates, and where the
 * numbers come from. The toggle switches between the real 13 Dec market and the spec example.
 */
export default function MarketStrip({ markets, marketId, onSelectMarket, inputs, edited }) {
  const market = markets.find((m) => m.id === marketId) ?? markets[0];

  const stats = [
    {
      term: "Fixed rate",
      def: "The implied APR. Shorting YU locks this rate in for you until maturity.",
      value: formatPercent(inputs.rFix),
    },
    {
      term: "Funding now",
      def: "The perp's current funding rate on the exchange. This is the floating rate you swap away.",
      value: formatPercent(inputs.rFloat),
    },
    {
      term: "Maturity",
      def: "When the swap ends and the last settlement is paid.",
      value: market.maturity ?? `${inputs.T} days`,
      sub: market.maturity ? `${inputs.T} days` : null,
    },
    {
      term: "Settles every",
      def: "How often Boros pays the difference between the fixed and floating rates.",
      value: `${inputs.h} hours`,
    },
  ];

  return (
    <section className="market" aria-label="Market">
      <div className="market-id">
        <div className="market-name">
          <span className="market-pair">{market.pair}</span>
          <span className="market-venue">{market.venue}</span>
        </div>
        <p className="market-source">
          <span className={market.observed ? "tag tag-observed" : "tag"}>
            {market.observed ? "Observed" : "Illustrative"}
          </span>
          {edited ? "Edited by you" : market.source}
        </p>
      </div>

      <dl className="market-stats">
        {stats.map((s) => (
          <div key={s.term}>
            <dt>
              <Term def={s.def}>{s.term}</Term>
            </dt>
            <dd className="num">
              {s.value}
              {s.sub && <span className="market-sub"> · {s.sub}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="market-switch" role="group" aria-label="Choose the data">
        {markets.map((m) => (
          <button
            key={m.id}
            type="button"
            className={m.id === marketId ? "switch-btn is-active" : "switch-btn"}
            aria-pressed={m.id === marketId}
            onClick={() => onSelectMarket(m.id)}
          >
            {m.short}
          </button>
        ))}
      </div>
    </section>
  );
}
