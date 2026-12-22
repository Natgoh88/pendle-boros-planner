import { formatCollateral, formatCollateralRange, formatPercent } from "../format.js";

const isNumber = (value) => typeof value === "number" && !Number.isNaN(value);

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

export default function ResultsPanel({ inputs = {}, engineResult = null }) {
  const unit = inputs.collateralUnit || "ETH";
  const hasResults = engineResult !== null && typeof engineResult === "object";
  const r = engineResult ?? {};

  // How far the mark rate can move against the position before liquidation, in percentage points.
  const headroom =
    isNumber(r.liquidationRate) && isNumber(inputs.rMark)
      ? Math.abs(r.liquidationRate - inputs.rMark) * 100
      : null;

  const headline = [
    {
      label: "Effective fixed rate",
      value: formatPercent(r.effectiveFixedRate),
      note: isNumber(inputs.rFix)
        ? `vs ${formatPercent(inputs.rFix)} quoted, after Boros fees`
        : "after Boros fees",
      tone: "accent",
    },
    {
      label: "Net locked in",
      value: formatCollateral(r.netLockedIn, unit),
      note: "fixed leg minus fees, held to maturity",
    },
    {
      label: "Liquidated if mark reaches",
      value: formatPercent(r.liquidationRate),
      note: headroom === null ? "no liquidation point found" : `${headroom.toFixed(2)} pts away`,
      tone: headroom !== null && headroom < 2 ? "risk" : undefined,
    },
    {
      label: "Initial margin to open",
      value: formatCollateral(r.initialMargin, unit),
      note: "minimum collateral at entry",
    },
  ];

  const rateAndFees = [
    { label: "Effective fixed rate", value: formatPercent(r.effectiveFixedRate) },
    { label: "Net locked in", value: formatCollateral(r.netLockedIn, unit) },
    { label: "Taker fee", value: formatCollateral(r.takerFee, unit) },
    { label: "Settlement fees", value: formatCollateral(r.settlementFees, unit) },
    { label: "Entrance fee", value: formatCollateral(r.entranceFee, unit) },
  ];

  const exposureAndRisk = [
    {
      label: "Rate sensitivity now (per 1 percentage point)",
      value: formatCollateral(r.rateSensitivity, unit),
    },
    { label: "Typical daily swing", value: formatCollateral(r.dailyRange, unit) },
    { label: "Unrealised P&L", value: formatCollateral(r.unrealisedPnl, unit) },
    { label: "Initial margin to open (IM)", value: formatCollateral(r.initialMargin, unit) },
    { label: "Maintenance margin now (MM)", value: formatCollateral(r.maintenanceMargin, unit) },
    { label: "Liquidation implied APR", value: formatPercent(r.liquidationRate) },
    { label: "Liquidation penalty", value: formatCollateralRange(r.liquidationPenalty, unit) },
    {
      label: "Liquidation fee",
      // The rate isn't published, and a missing value must not read as a free fee.
      value:
        Number(inputs.fL) > 0
          ? formatCollateral(r.liquidationFee, unit)
          : "Not included (rate not published)",
      muted: !(Number(inputs.fL) > 0),
    },
  ];

  const renderRows = (rows) =>
    rows.map((item) => (
      <div className="kv-row" key={item.label}>
        <dt>{item.label}</dt>
        <dd className={item.muted ? "num is-muted" : "num"}>{item.value}</dd>
      </div>
    ));

  return (
    <section className="panel results" aria-labelledby="results-heading">
      <div className="panel-head">
        <h2 id="results-heading">Results</h2>
        <p className="panel-sub">Held to maturity, simulated funds</p>
      </div>

      {!hasResults && (
        <p role="status" className="empty">
          Results appear once the inputs are complete.
        </p>
      )}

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

      <div className="kv-columns">
        <div>
          <h3 className="kv-title">Rate and fees</h3>
          <dl className="kv">{renderRows(rateAndFees)}</dl>
        </div>
        <div>
          <h3 className="kv-title">Exposure and risk</h3>
          <dl className="kv">{renderRows(exposureAndRisk)}</dl>
        </div>
      </div>
    </section>
  );
}
