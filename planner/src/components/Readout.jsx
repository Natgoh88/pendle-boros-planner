import { isNumber } from "../model.js";
import { formatCollateral, formatPercent } from "../format.js";

const pct = (v) => (isNumber(v) ? formatPercent(v) : "--");
const eth = (v, unit) => (isNumber(v) ? formatCollateral(v, unit) : "--");
// Amounts inside sentences: drop trailing zeros, so 1.00000 ETH reads as 1 ETH.
const plain = (v, unit) => (isNumber(v) ? `${Number(v.toFixed(5))} ${unit}` : "--");

/** The answer in two sentences, above the chart that shows it. */
export default function Readout({ inputs, results, breakEven, hasErrors, canOpen, maturityLabel }) {
  const unit = inputs.collateralUnit;
  const short = inputs.side !== "long";
  const liq = results.liquidationRate;
  const when = maturityLabel ? `by ${maturityLabel}` : `over ${inputs.T} days`;

  if (hasErrors) {
    return (
      <div className="readout" id="answer">
        <p className="readout-lead">Fix the highlighted inputs to see the result.</p>
      </div>
    );
  }

  let risk;
  if (!canOpen) {
    risk = (
      <>
        You need at least{" "}
        <strong className="is-negative">{eth(results.initialMargin, unit)}</strong> of collateral to
        open this position.
      </>
    );
  } else if (isNumber(liq)) {
    risk = (
      <>
        With {plain(inputs.C, unit)} posted, if only the Boros rate moves, this position could be
        liquidated at <strong className="is-negative">{pct(liq)}</strong>. Funding payments and fees
        can bring that point closer over time.
      </>
    );
  } else if (results.liquidationStatus === "NOT_LIQUIDATABLE") {
    risk = (
      <>
        With {plain(inputs.C, unit)} posted, no realistic move in the Boros rate alone would
        liquidate this position. Funding payments and fees can still use up the collateral.
      </>
    );
  }

  return (
    <div className="readout" id="answer">
      <p className="readout-lead">
        {short ? (
          <>
            Shorting {inputs.N} YU locks in{" "}
            <strong>{pct(results.effectiveFixedRate)} a year after fees</strong>, about{" "}
            {eth(results.netLockedIn, unit)} {when}.
          </>
        ) : (
          <>
            Going long {inputs.N} YU comes out ahead if funding averages more than{" "}
            <strong>{pct(breakEven)} a year</strong> {when}.
          </>
        )}
      </p>
      {risk && <p className="readout-risk">{risk}</p>}
    </div>
  );
}
