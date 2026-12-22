import Term from "./Term.jsx";
import { formatCollateral, formatPercent } from "../format.js";

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * "What if the rate moves?" Two sliders drive the mark rate and the days left, and the panel
 * shows the paper loss, the margin Boros would require and whether the position survives.
 */
export default function StressTest({ inputs, results, cushion, entryLiquidation, onField }) {
  const unit = inputs.collateralUnit || "ETH";
  const { side, rFix, rMark, T, TRem, C } = inputs;
  // The liquidation rate with the days left on the slider, rounded to 5 dp on the liquidatable
  // side (up for a short, down for a long) so the button always lands on "Liquidated".
  const stressLiquidation = isNumber(results?.liquidationRate)
    ? (side === "long" ? Math.floor : Math.ceil)(results.liquidationRate * 1e5) / 1e5
    : null;
  // The slider always reaches the current rate and both liquidation points.
  const span = Math.max(
    0.2,
    ...[entryLiquidation, stressLiquidation, rMark]
      .filter(isNumber)
      .map((rate) => Math.abs(rate - rFix) * 1.1),
  );
  const min = Number((rFix - span).toFixed(4));
  const max = Number((rFix + span).toFixed(4));
  const move = (rMark - rFix) * 100;

  const pnl = results?.unrealisedPnl;
  const mm = results?.maintenanceMargin;
  const balance = isNumber(pnl) && isNumber(C) ? C + pnl : null;
  const liquidated = isNumber(cushion) && cushion < 0;
  const ratio = isNumber(balance) && isNumber(mm) && mm > 0 && balance > 0 ? balance / mm : null;

  const presets = [
    { label: "No move", rate: rFix },
    { label: "+10 pts", rate: rFix + 0.1 },
    { label: "−5 pts", rate: rFix - 0.05 },
  ];
  if (stressLiquidation !== null) {
    presets.push({ label: "To liquidation", rate: stressLiquidation });
  }

  return (
    <section className="panel" aria-labelledby="stress-heading">
      <div className="panel-head">
        <h2 id="stress-heading">Stress test</h2>
        {isNumber(cushion) && (
          <span
            className={liquidated ? "status status-bad" : "status status-ok"}
            role="status"
            aria-live="polite"
          >
            {liquidated ? "Liquidated" : "Survives"}
          </span>
        )}
      </div>
      <p className="panel-sub">
        The same point as on the chart, with finer control. This is a what-if, not a forecast.
      </p>
      <div className="split">
        <div className="sliders">
          <div className="slider">
            <div className="slider-head">
              <label htmlFor="stress-rate">
                <Term def="The rate Boros uses to value your position. It's a recent average of traded rates, so it can move away from the rate you locked in.">
                  Boros mark rate
                </Term>
              </label>
              <span className="num slider-value">
                {formatPercent(rMark)}{" "}
                <span className={move > 0 ? "delta up" : move < 0 ? "delta down" : "delta"}>
                  {move >= 0 ? "+" : "−"}
                  {Math.abs(move).toFixed(2)} pts
                </span>
              </span>
            </div>
            <input
              id="stress-rate"
              className="range"
              type="range"
              min={min}
              max={max}
              step="0.0005"
              value={isNumber(rMark) ? rMark : rFix}
              onChange={(e) => onField("rMark", Number(e.target.value))}
            />
            <div className="picks" role="group" aria-label="Rate presets">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onField("rMark", Number(p.rate.toFixed(6)))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="slider">
            <div className="slider-head">
              <label htmlFor="stress-days">Days left to maturity</label>
              <span className="num slider-value">
                {TRem} <span className="delta">of {T}</span>
              </span>
            </div>
            <input
              id="stress-days"
              className="range"
              type="range"
              min="1"
              max={Math.max(1, T)}
              step="1"
              value={isNumber(TRem) ? TRem : T}
              onChange={(e) => onField("TRem", Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <dl className="stress-grid">
            <div>
              <dt>Paper P&amp;L</dt>
              <dd className={isNumber(pnl) && pnl < 0 ? "num is-negative" : "num"}>
                {isNumber(pnl) ? formatCollateral(pnl, unit) : "--"}
              </dd>
            </div>
            <div>
              <dt>Balance after the move</dt>
              <dd className="num">{isNumber(balance) ? formatCollateral(balance, unit) : "--"}</dd>
            </div>
            <div>
              <dt>
                <Term def="Collateral Boros requires you to keep at this rate. If your balance falls below it, the position can be liquidated.">
                  Margin required
                </Term>
              </dt>
              <dd className="num">{isNumber(mm) ? formatCollateral(mm, unit) : "--"}</dd>
            </div>
            <div>
              <dt>{liquidated ? "Shortfall" : "Cushion"}</dt>
              <dd className={liquidated ? "num is-negative" : "num"}>
                {isNumber(cushion) ? formatCollateral(cushion, unit) : "--"}
                {isNumber(ratio) && (
                  <span className="stress-ratio">{ratio.toFixed(2)}× the margin</span>
                )}
              </dd>
            </div>
          </dl>
          <p className="footnote">
            Ignores settlements and fees between now and the move. Collateral stays as entered.
          </p>
        </div>
      </div>
    </section>
  );
}
