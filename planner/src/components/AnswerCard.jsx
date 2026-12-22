import Term from "./Term.jsx";
import { formatCollateral, formatCollateralRange, formatPercent } from "../format.js";

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
const pct = (v) => (isNumber(v) ? formatPercent(v) : "--");
const eth = (v, unit) => (isNumber(v) ? formatCollateral(v, unit) : "--");
// Amounts inside sentences: drop trailing zeros, so 1.00000 ETH reads as 1 ETH.
const plain = (v, unit) => (isNumber(v) ? `${Number(v.toFixed(5))} ${unit}` : "--");

// Show "0.09425 ETH" as a large figure with a smaller unit beside it.
function Figure({ value }) {
  const [amount, ...unitParts] = String(value).split(" ");
  return (
    <>
      {amount}
      {unitParts.length > 0 && <span className="kpi-unit"> {unitParts.join(" ")}</span>}
    </>
  );
}

/**
 * Where the mark rate is now against where the position would be liquidated.
 */
function RiskGauge({ mark, liq, side }) {
  if (!isNumber(mark) || !isNumber(liq)) return null;
  const lo = Math.min(mark, liq);
  const hi = Math.max(mark, liq);
  const pad = Math.max((hi - lo) * 0.18, 0.005);
  const min = lo - pad;
  const max = hi + pad;
  const at = (v) => `${(((v - min) / (max - min)) * 100).toFixed(2)}%`;
  const danger =
    side === "short"
      ? { left: at(liq), right: "0%" }
      : { left: "0%", right: `${(100 - parseFloat(at(liq))).toFixed(2)}%` };
  return (
    <div className="gauge" aria-hidden="true">
      <div className="gauge-track">
        <div className="gauge-safe" />
        <div className="gauge-danger" style={danger} />
        <span className="gauge-marker gauge-now" style={{ left: at(mark) }}>
          <span className="gauge-label">
            Now <b className="num">{pct(mark)}</b>
          </span>
        </span>
        <span className="gauge-marker gauge-liq" style={{ left: at(liq) }}>
          <span className="gauge-label">
            Liquidation <b className="num">{pct(liq)}</b>
          </span>
        </span>
      </div>
    </div>
  );
}

export default function AnswerCard({
  inputs,
  results,
  breakEven,
  hasErrors,
  canOpen,
  maturityLabel,
  onCopyLink,
  copied,
}) {
  const unit = inputs.collateralUnit || "ETH";
  const r = results ?? {};
  const short = inputs.side !== "long";
  const status = r.liquidationStatus;
  const liq = r.liquidationRate;
  const mark = inputs.rFix; // at entry the mark sits at the fixed rate
  const distance = isNumber(liq) ? Math.abs(liq - mark) * 100 : null;
  const fees =
    isNumber(r.takerFee) && isNumber(r.settlementFees)
      ? r.takerFee + r.settlementFees + (inputs.E || 0)
      : null;
  const when = maturityLabel ? `by ${maturityLabel}` : `over ${inputs.T} days`;
  const tight = isNumber(distance) && distance < 2;

  let riskLine;
  if (!canOpen) {
    riskLine = (
      <>
        You need at least <strong className="is-risk">{eth(r.initialMargin, unit)}</strong> of
        collateral to open this position.
      </>
    );
  } else if (status === "NOT_LIQUIDATABLE") {
    riskLine = (
      <>
        With {plain(inputs.C, unit)} posted, no realistic move in the Boros rate alone would
        liquidate this position. Funding payments and fees can still use up the collateral.
      </>
    );
  } else if (isNumber(liq)) {
    riskLine = (
      <>
        With {plain(inputs.C, unit)} posted, if only the Boros rate moves, this position could be
        liquidated at <strong className={tight ? "is-risk" : undefined}>{pct(liq)}</strong>,{" "}
        {short ? "up" : "down"} from {pct(mark)} now. Funding payments and fees can bring that point
        closer over time.
      </>
    );
  }

  const headline = short
    ? [
        {
          label: "You lock in",
          value: pct(r.effectiveFixedRate),
          note: `a year, vs ${pct(inputs.rFix)} quoted`,
          tone: "accent",
        },
        { label: "Net over the term", value: eth(r.netLockedIn, unit), note: "after Boros fees" },
      ]
    : [
        {
          label: "Break-even funding",
          value: pct(breakEven),
          note: "average funding you need to come out ahead",
          tone: "accent",
        },
        { label: "Boros fees", value: eth(fees, unit), note: "over the term" },
      ];
  headline.push(
    {
      label: "Liquidated at",
      value: pct(liq),
      note: isNumber(distance)
        ? `${distance.toFixed(2)} pts from now`
        : hasErrors
          ? "fix the inputs first"
          : canOpen
            ? "no point found"
            : "too little collateral to open",
      tone: tight ? "risk" : undefined,
    },
    {
      label: "Minimum collateral",
      value: eth(r.initialMargin, unit),
      note: "needed to open",
    },
  );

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
    <section className="panel answer" aria-labelledby="answer-heading">
      <div className="answer-top">
        <h2 id="answer-heading" className="eyebrow-label">
          Result
        </h2>
        {onCopyLink && (
          <button type="button" className="link-button" onClick={onCopyLink} aria-live="polite">
            {copied ? "Link copied" : "Copy link to this scenario"}
          </button>
        )}
      </div>
      <p className="answer-lead">
        {hasErrors ? (
          "Fix the highlighted inputs to see the result."
        ) : short ? (
          <>
            Shorting {inputs.N} YU locks in <strong>{pct(r.effectiveFixedRate)} a year</strong>{" "}
            after fees, about <strong>{eth(r.netLockedIn, unit)}</strong> {when}.
          </>
        ) : (
          <>
            Going long {inputs.N} YU means paying {pct(inputs.rFix)} fixed and receiving funding.
            After fees you come out ahead if funding averages more than{" "}
            <strong>{pct(breakEven)}</strong> {when}.
          </>
        )}
      </p>
      {!hasErrors && riskLine && <p className="answer-risk">{riskLine}</p>}

      <RiskGauge mark={mark} liq={liq} side={short ? "short" : "long"} />

      <div className="kpis">
        {headline.map((item) => (
          <div className={item.tone ? `kpi kpi-${item.tone}` : "kpi"} key={item.label}>
            <p className="kpi-label">{item.label}</p>
            <p className="kpi-value num">
              <Figure value={item.value} />
            </p>
            <p className="kpi-note">{item.note}</p>
          </div>
        ))}
      </div>

      <details className="explain">
        <summary>How this is calculated</summary>
        <div className="explain-body">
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
      </details>

      <details className="explain">
        <summary>All figures</summary>
        <dl className="kv explain-body">
          {breakdown.map(([label, value]) => (
            <div className="kv-row" key={label}>
              <dt>{label}</dt>
              <dd className={String(value).startsWith("Not included") ? "num is-muted" : "num"}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}

const REPO_DOCS = "https://github.com/Natgoh88/pendle-boros-planner/blob/main/docs";
