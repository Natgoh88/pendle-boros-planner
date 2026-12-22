import Term from "./Term.jsx";
import { isNumber } from "../model.js";
import { formatPercent } from "../format.js";

/** Which market, how long it runs, and its rates at the snapshot. */
export default function MarketBar({ markets, marketId, onSelectMarket, inputs, edited }) {
  const market = markets.find((m) => m.id === marketId) ?? markets[0];
  const stats = [
    {
      term: "Funding now",
      def: "The live estimate of the perp's funding rate at the snapshot, as a yearly rate. This is the changing income you swap away.",
      value: formatPercent(inputs.rFloat),
    },
    isNumber(market.openInterest) && {
      term: "Open interest",
      def: "The size of all open positions in this market. Small numbers mean a thin market.",
      value: `${market.openInterest} ETH`,
    },
    isNumber(market.volume24h) && {
      term: "24h volume",
      def: "How much traded in the day before the snapshot.",
      value: `${market.volume24h} ETH`,
    },
    {
      term: "Daily volatility",
      def: "The typical daily move in the implied APR, as Boros displays it.",
      value: `±${formatPercent(inputs.sigmaD)}`,
    },
    {
      term: "Settles every",
      def: "How often Boros pays the difference between the fixed and floating rates.",
      value: `${inputs.h} hours`,
    },
  ].filter(Boolean);

  return (
    <section className="market" aria-label="Market">
      <div className="market-top">
        <div className="market-id">
          <svg className="eth" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="12" />
            <path d="M12 3.5 6.8 12.2 12 15.2l5.2-3z M6.8 13.6 12 20.5l5.2-6.9-5.2 3z" />
          </svg>
          <span className="market-pair">{market.pair}</span>
          <span className="market-venue">
            {market.venue}
            {market.marketNumber && `, market ${market.marketNumber}`}
          </span>
        </div>
        <div className="market-term">
          <strong>{inputs.T} days</strong>
          <span>{market.maturity && !edited ? `Matures ${market.maturity}` : "to maturity"}</span>
        </div>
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
      </div>
      <div className="market-stats">
        <div className="market-hero">
          <span className="num">{formatPercent(inputs.rFix)}</span>
          <Term def="The implied APR: the fixed rate the market is trading at. Shorting YU locks it in for you until maturity.">
            Implied APR
          </Term>
        </div>
        <dl>
          {stats.map((s) => (
            <div key={s.term}>
              <dt>
                <Term def={s.def}>{s.term}</Term>
              </dt>
              <dd className="num">{s.value}</dd>
            </div>
          ))}
        </dl>
        <p className="market-source">
          {edited
            ? "Edited by you"
            : market.observed
              ? "Observed 13 Dec 2026, 14:32 UTC"
              : "Made-up inputs from the spec"}
        </p>
      </div>
    </section>
  );
}
