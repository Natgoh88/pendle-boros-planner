function formatPercent(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${(value * 100).toFixed(2)}%`;
}

function formatCollateral(value, unit = "ETH") {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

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
      label: "Rate sensitivity (per 1 percentage point)",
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
      label: "Initial margin (IM)",
      value: formatCollateral(engineResult?.initialMargin, unit),
    },
    {
      label: "Maintenance margin (MM)",
      value: formatCollateral(engineResult?.maintenanceMargin, unit),
    },
    {
      label: "Liquidation implied APR",
      value: formatPercent(engineResult?.liquidationRate),
    },
    {
      label: "Liquidation penalty",
      value: formatCollateral(engineResult?.liquidationPenalty, unit),
    },
    {
      label: "Liquidation fee",
      value: formatCollateral(engineResult?.liquidationFee, unit),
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
