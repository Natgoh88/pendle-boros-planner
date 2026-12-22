import { isNumber } from "../model.js";
import { formatPercent } from "../format.js";
import Term from "./Term.jsx";

const signed = (v) =>
  isNumber(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(4)}` : "--";

/**
 * Laid out like an order book, but each row is a Boros rate and what the position is worth there.
 * The bar behind a row is the cushion left before liquidation.
 */
export default function RateLadder({ ladder, inputs, liquidationRate, canOpen, onPick }) {
  const { rMark, rFix, side, TRem, T } = inputs;
  const unit = inputs.collateralUnit;
  const all = [...ladder.above, ladder.entry, ...ladder.below];
  const deepest = Math.max(
    ...all.map((r) => (isNumber(r.cushion) ? Math.abs(r.cushion) : 0)),
    1e-9,
  );

  const row = (r, kind) => {
    const dead = canOpen && isNumber(r.cushion) && r.cushion < 0;
    const active = Math.abs(r.rate - rMark) < 5e-7;
    const cls = [
      "ladder-row",
      kind === "entry" ? "is-entry" : "",
      dead ? "is-dead" : "",
      active ? "is-active" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <li key={`${kind}-${r.rate}`}>
        <button
          type="button"
          className={cls}
          disabled={!canOpen}
          aria-pressed={active}
          onClick={() => onPick(r.rate)}
        >
          <span
            className="ladder-bar"
            style={{ width: `${canOpen ? (Math.abs(r.cushion ?? 0) / deepest) * 100 : 0}%` }}
          />
          <span className="num ladder-rate">{formatPercent(r.rate).replace("-", "−")}</span>
          <span
            className={`num ${!canOpen ? "" : r.pnl < 0 ? "is-negative" : r.pnl > 0 ? "is-positive" : ""}`}
          >
            {canOpen ? signed(r.pnl) : "--"}
          </span>
          <span className="num">
            {!canOpen
              ? "--"
              : dead
                ? "Liquidated"
                : isNumber(r.cushion)
                  ? r.cushion.toFixed(4)
                  : "--"}
          </span>
        </button>
      </li>
    );
  };

  const rows = (list, kind) => {
    const out = [];
    list.forEach((r, i) => {
      const next = list[i + 1];
      out.push(row(r, kind));
      // Show exactly where the boundary falls between two rows.
      const hi = r.rate;
      const lo = next?.rate ?? (kind === "above" ? rFix : -Infinity);
      if (canOpen && isNumber(liquidationRate) && liquidationRate < hi && liquidationRate >= lo) {
        out.push(
          <li key="liq" className="ladder-liq">
            <span>Liquidation</span>
            <span className="num">{formatPercent(liquidationRate)}</span>
          </li>,
        );
      }
    });
    return out;
  };

  return (
    <section className="ladder" aria-labelledby="ladder-heading">
      <div className="block-head">
        <h2 id="ladder-heading">Rate ladder</h2>
        <span className="block-meta">{TRem === T ? "at entry" : `${TRem} days left`}</span>
      </div>
      <div className="ladder-cols" aria-hidden="true">
        <span>If the rate is</span>
        <span>P&amp;L ({unit})</span>
        <span>Cushion</span>
      </div>
      <ul className="ladder-list">
        {rows(ladder.above, "above")}
        {row(ladder.entry, "entry")}
        {rows(ladder.below, "below")}
      </ul>
      <p className="ladder-note">
        <Term def="Your balance at that rate minus the maintenance margin Boros requires there. At zero the position can be liquidated.">
          Cushion
        </Term>{" "}
        is what is left before a {side === "long" ? "long" : "short"} is liquidated. Pick a row to
        test it.
      </p>
    </section>
  );
}
