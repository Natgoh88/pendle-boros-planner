import Term from "./Term.jsx";
import { isNumber } from "../model.js";
import { formatCollateral, formatPercent } from "../format.js";

const pct = (v) => (isNumber(v) ? formatPercent(v) : "--");
const eth = (v, unit) => (isNumber(v) ? formatCollateral(v, unit) : "--");
// Amounts inside sentences: drop trailing zeros, so 1.00000 ETH reads as 1 ETH.
const plain = (v, unit) => (isNumber(v) ? `${Number(v.toFixed(5))} ${unit}` : "--");

/** The result as a headline, the risk in one sentence, and the figures behind both. */
export default function Answer({
  inputs,
  results,
  breakEven,
  hasErrors,
  canOpen,
  maturityLabel,
  copied,
  onCopyLink,
}) {
  const unit = inputs.collateralUnit;
  const short = inputs.side !== "long";
  const liq = results.liquidationRate;
  const when = maturityLabel ? `by ${maturityLabel}` : `over ${inputs.T} days`;

  if (hasErrors) {
    return (
      <div className="answer">
        <p className="answer-lead">Fix the highlighted inputs to see the result.</p>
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

  const fees =
    isNumber(results.takerFee) && isNumber(results.settlementFees)
      ? results.takerFee + results.settlementFees + inputs.E
      : null;
  const facts = [
    short && {
      label: `${canOpen ? "You keep" : "You would keep"} ${when}`,
      value: eth(results.netLockedIn, unit),
    },
    {
      label: "Boros fees",
      def: "Taker fee, settlement fees and the entrance fee, over the whole term. Already taken off the rate above.",
      value: eth(fees, unit),
    },
    {
      label: "Liquidation rate",
      def: "The Boros rate where your collateral no longer covers the maintenance margin, if nothing else changes.",
      value: pct(liq),
      tone: isNumber(liq) ? "is-negative" : "",
    },
    {
      label: "Minimum to open",
      def: "The least collateral Boros needs before you can open this position.",
      value: eth(results.initialMargin, unit),
    },
  ].filter(Boolean);

  return (
    <div className="answer">
      <div className="answer-head">
        <p className="answer-lead">
          {canOpen
            ? short
              ? "You lock in "
              : "You break even at "
            : short
              ? "You would lock in "
              : "You would break even at "}
          <strong className="num">
            {pct(short ? results.effectiveFixedRate : breakEven)} a year
          </strong>{" "}
          after fees
        </p>
        <button type="button" className="text-button" onClick={onCopyLink}>
          <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
        </button>
      </div>
      {risk && <p className="answer-risk">{risk}</p>}
      <dl className="facts">
        {facts.map((f) => (
          <div key={f.label}>
            <dt>{f.def ? <Term def={f.def}>{f.label}</Term> : f.label}</dt>
            <dd className={`num ${f.tone ?? ""}`}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
