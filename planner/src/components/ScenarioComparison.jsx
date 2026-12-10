function formatPercent(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${(value * 100).toFixed(2)}%`;
}

function formatCollateral(value, unit = "ETH") {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

const DEFAULT_SCENARIOS = [
  { id: "flat", label: "Flat (at entry implied APR)" },
  { id: "dries-up", label: "Funding dries up (0%)" },
  { id: "negative", label: "Funding flips negative (-5%)" },
  { id: "spike", label: "Funding spikes (30%)" },
  { id: "historical", label: "Historical replay (60-day window)" },
  { id: "shock", label: "Rate shock (max 1-day move / 10 pt stress)" },
];

export default function ScenarioComparison({ inputs = {}, scenarios = DEFAULT_SCENARIOS }) {
  const unit = inputs.collateralUnit || "ETH";
  const rows = Array.isArray(scenarios) && scenarios.length > 0 ? scenarios : DEFAULT_SCENARIOS;
  const hasComputedRows = rows.some((row) => row && typeof row === "object" && row.hasOutputs);

  return (
    <section className="card" aria-labelledby="scenario-comparison-heading">
      <h2 id="scenario-comparison-heading">Scenario comparison</h2>

      {!hasComputedRows && (
        <p role="status" className="lead">
          Scenario outputs are pending engine and scenario data. Showing one row per scenario with
          placeholder slots.
        </p>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Scenario</th>
              <th scope="col">Effective fixed rate</th>
              <th scope="col">Net locked in</th>
              <th scope="col">Unrealised P&amp;L</th>
              <th scope="col">Maintenance margin (MM)</th>
              <th scope="col">Liquidation implied APR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const key = row?.id ?? row?.label ?? index;
              return (
                <tr key={key}>
                  <th scope="row">{row?.label ?? `Scenario ${index + 1}`}</th>
                  <td>{formatPercent(row?.effectiveFixedRate)}</td>
                  <td>{formatCollateral(row?.netLockedIn, unit)}</td>
                  <td>{formatCollateral(row?.unrealisedPnl, unit)}</td>
                  <td>{formatCollateral(row?.maintenanceMargin, unit)}</td>
                  <td>{formatPercent(row?.liquidationRate)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
