import { isNumber } from "../model.js";
import { formatPercent } from "../format.js";

const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(4)}`;

/**
 * What the position is worth at a range of Boros rates, as bars either side of zero: losses to
 * the left, gains to the right. Rows past the liquidation rate are hatched.
 */
export default function RateLadder({ ladder, inputs, liquidationRate, canOpen, onPick }) {
  const { rMark, rFix, TRem, T } = inputs;
  const unit = inputs.collateralUnit;
  const all = [...ladder.above, ladder.entry, ...ladder.below];
  const widest = (pick) => Math.max(...all.map((r) => (isNumber(r.pnl) ? pick(r.pnl) : 0)), 0);
  const loss = widest((v) => -v);
  const gain = widest((v) => v);
  const total = Math.max(loss + gain, 1e-9);
  const zero = loss + gain > 0 ? (loss / total) * 100 : 50;

  const row = (r, kind) => {
    const dead = canOpen && isNumber(r.cushion) && r.cushion < 0;
    const active = Math.abs(r.rate - rMark) < 5e-7;
    const size = canOpen && isNumber(r.pnl) ? (Math.abs(r.pnl) / total) * 100 : 0;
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
          <span className="num ladder-rate">{formatPercent(r.rate).replace("-", "−")}</span>
          <span className="ladder-track" aria-hidden="true">
            <span
              className={r.pnl < 0 ? "ladder-bar is-loss" : "ladder-bar is-gain"}
              style={{ left: `${r.pnl < 0 ? zero - size : zero}%`, width: `${size}%` }}
            />
            <span className="ladder-zero" style={{ left: `${zero}%` }} />
          </span>
          <span className="num ladder-pnl">
            {canOpen && isNumber(r.pnl) ? signed(r.pnl) : "--"}
            {dead && <span className="sr-only">, liquidated</span>}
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
      const lo = next?.rate ?? (kind === "above" ? rFix : -Infinity);
      if (
        canOpen &&
        isNumber(liquidationRate) &&
        liquidationRate < r.rate &&
        liquidationRate >= lo
      ) {
        out.push(
          <li key="liq" className="ladder-liq">
            Liquidated {kind === "above" ? "above" : "below"} {formatPercent(liquidationRate)}
          </li>,
        );
      }
    });
    return out;
  };

  return (
    <section className="ladder" aria-labelledby="ladder-heading">
      <h2 id="ladder-heading">If the Boros rate moves to…</h2>
      <p className="ladder-note">
        Profit or loss in {unit} {TRem === T ? "straight after entry" : `with ${TRem} days left`}.
        Pick a row to put it on the chart.
      </p>
      <ul className="ladder-list">
        {rows(ladder.above, "above")}
        {row(ladder.entry, "entry")}
        {rows(ladder.below, "below")}
      </ul>
    </section>
  );
}
