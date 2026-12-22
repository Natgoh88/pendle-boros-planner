import { formatCollateral, formatCollateralRange, formatPercent } from "../format.js";

export default function ResultsPanel({ inputs = {}, engineResult = null }) {
  const unit = inputs.collateralUnit || "ETH";
  const hasResults = engineResult !== null && typeof engineResult === "object";

  const rateAndFees = [
    {
      label: "Effective fixed rate",
      value: formatPercent(engineResult?.effectiveFixedRate),
    },
    {
      label: "Net locked in",
      value: formatCollateral(engineResult?.netLockedIn, unit),
    },
    {
      label: "Taker fee",
      value: formatCollateral(engineResult?.takerFee, unit),
    },
    {
      label: "Settlement fees",
      value: formatCollateral(engineResult?.settlementFees, unit),
    },
    {
      label: "Entrance fee",
      value: formatCollateral(engineResult?.entranceFee, unit),
    },
  ];

  const exposureAndRisk = [
    {
      label: "Rate sensitivity now (per 1 percentage point)",
      value: formatCollateral(engineResult?.rateSensitivity, unit),
    },
    {
      label: "Typical daily swing",
      value: formatCollateral(engineResult?.dailyRange, unit),
    },
    {
      label: "Unrealised P&L",
      value: formatCollateral(engineResult?.unrealisedPnl, unit),
    },
    {
      label: "Initial margin to open (IM)",
      value: formatCollateral(engineResult?.initialMargin, unit),
    },
    {
      label: "Maintenance margin now (MM)",
      value: formatCollateral(engineResult?.maintenanceMargin, unit),
    },
    {
      label: "Liquidation implied APR",
      value: formatPercent(engineResult?.liquidationRate),
    },
    {
      label: "Liquidation penalty",
      value: formatCollateralRange(engineResult?.liquidationPenalty, unit),
    },
    {
      label: "Liquidation fee",
      // The rate isn't published, and a missing value must not read as a free fee.
      value:
        Number(inputs.fL) > 0
          ? formatCollateral(engineResult?.liquidationFee, unit)
          : "Not included (rate not published)",
    },
  ];

  return (
    <section className="card" aria-labelledby="results-heading">
      <h2 id="results-heading">Results</h2>

      {!hasResults && (
        <p role="status" className="lead">
          Engine outputs are pending engine stubs. Showing placeholder slots.
        </p>
      )}

      <div className="grid">
        <div>
          <h3>Rate and fees</h3>
          <dl>
            {rateAndFees.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <h3>Exposure and risk</h3>
          <dl>
            {exposureAndRisk.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
