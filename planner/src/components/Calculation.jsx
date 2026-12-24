import Term from "./Term.jsx";
import { isNumber } from "../model.js";
import { formatCollateral, formatCollateralRange, formatPercent } from "../format.js";

const REPO_DOCS = "https://github.com/Natgoh88/pendle-boros-planner/blob/main/docs";
const pct = (v) => (isNumber(v) ? formatPercent(v) : "--");
const eth = (v, unit) => (isNumber(v) ? formatCollateral(v, unit) : "--");

/** The working behind the headline rate, line by line, and every figure the engine returns. */
export default function Calculation({ inputs, results: r, breakEven }) {
  const unit = inputs.collateralUnit;
  const short = inputs.side !== "long";
  const liq = r.liquidationRate;
  const breakdown = [
    ["Fixed rate (implied APR)", pct(inputs.rFix)],
    ...(short
      ? [["Effective fixed rate after fees", pct(r.effectiveFixedRate)]]
      : [["Break-even funding", pct(breakEven)]]),
    [short ? "Fixed leg you receive" : "Fixed leg you pay", eth(r.fixedLeg, unit)],
    ["Taker fee", eth(r.takerFee, unit)],
    ["Settlement fees", eth(r.settlementFees, unit)],
    ["Entrance fee", eth(inputs.E, unit)],
    ...(short ? [["Net locked in", eth(r.netLockedIn, unit)]] : []),
    ["Rate sensitivity (per 1 percentage point)", eth(r.rateSensitivity, unit)],
    ["Typical daily swing", eth(r.dailyRange, unit)],
    ["Initial margin to open", eth(r.initialMargin, unit)],
    ["Maintenance margin at entry", eth(r.maintenanceMargin, unit)],
    ["Liquidation implied APR", pct(liq)],
    ["Liquidation penalty", formatCollateralRange(r.liquidationPenalty, unit)],
    [
      "Liquidation fee",
      Number(inputs.fL) > 0 ? eth(r.liquidationFee, unit) : "Not included (rate not published)",
    ],
  ];

  return (
    <div className="split">
      <section className="panel" aria-labelledby="calc-heading">
        <h2 id="calc-heading">
          {short ? "From quoted rate to what you keep" : "Your break-even rate"}
        </h2>
        <div>
          {short ? (
            <table className="calc">
              <tbody>
                <tr>
                  <td>
                    <Term def="The fixed payments you receive over the term: size × fixed rate × days / 365.">
                      Fixed leg
                    </Term>
                  </td>
                  <td className="calc-formula num">
                    {inputs.N} × {pct(inputs.rFix)} × {inputs.T}/365
                  </td>
                  <td className="num">{eth(r.fixedLeg, unit)}</td>
                </tr>
                <tr>
                  <td>− Taker fee</td>
                  <td className="calc-formula num">
                    {inputs.N} × {pct(inputs.fT)} × {inputs.T}/365
                  </td>
                  <td className="num">{eth(r.takerFee, unit)}</td>
                </tr>
                <tr>
                  <td>− Settlement fees</td>
                  <td className="calc-formula num">
                    {inputs.N} × {pct(inputs.fS)} × {inputs.T}/365
                  </td>
                  <td className="num">{eth(r.settlementFees, unit)}</td>
                </tr>
                <tr>
                  <td>− Entrance fee</td>
                  <td className="calc-formula num">flat, once per market</td>
                  <td className="num">{eth(inputs.E, unit)}</td>
                </tr>
                <tr className="calc-total">
                  <td>Net locked in</td>
                  <td />
                  <td className="num">{eth(r.netLockedIn, unit)}</td>
                </tr>
                <tr className="calc-total">
                  <td>Effective rate</td>
                  <td className="calc-formula num">
                    net ÷ {inputs.N} × 365/{inputs.T}
                  </td>
                  <td className="num">{pct(r.effectiveFixedRate)}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <table className="calc">
              <tbody>
                <tr>
                  <td>Fixed rate you pay</td>
                  <td className="calc-formula num">implied APR at entry</td>
                  <td className="num">{pct(inputs.rFix)}</td>
                </tr>
                <tr>
                  <td>+ Taker fee</td>
                  <td className="calc-formula num">a year</td>
                  <td className="num">{pct(inputs.fT)}</td>
                </tr>
                <tr>
                  <td>+ Settlement fee</td>
                  <td className="calc-formula num">a year</td>
                  <td className="num">{pct(inputs.fS)}</td>
                </tr>
                <tr>
                  <td>+ Entrance fee as a rate</td>
                  <td className="calc-formula num">
                    {eth(inputs.E, unit)} ÷ {inputs.N} × 365/{inputs.T}
                  </td>
                  <td className="num">
                    {isNumber(breakEven)
                      ? pct(breakEven - inputs.rFix - inputs.fT - inputs.fS)
                      : "--"}
                  </td>
                </tr>
                <tr className="calc-total">
                  <td>Break-even funding</td>
                  <td className="calc-formula num">average over {inputs.T} days</td>
                  <td className="num">{pct(breakEven)}</td>
                </tr>
              </tbody>
            </table>
          )}
          <p className="explain-note">
            <strong>Liquidation:</strong> Boros can close the position when collateral plus
            unrealised P&amp;L falls below the{" "}
            <Term def="Collateral you must keep. It grows as the mark rate moves against you, so it is recalculated at every rate.">
              maintenance margin
            </Term>
            . The planner finds the mark rate where the two meet, recomputing the margin at each
            rate. Formulas are in <a href={`${REPO_DOCS}/spec.md`}>docs/spec.md</a>.
          </p>
        </div>
      </section>
      <section className="panel" aria-labelledby="figures-heading">
        <h2 id="figures-heading">All figures</h2>
        <dl className="rows">
          {breakdown.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="num">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
