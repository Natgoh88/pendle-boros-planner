import { formatCollateral, formatPercent } from "../format.js";
import flatScenario from "../scenarios/flat.json";
import driesUpScenario from "../scenarios/funding-dries-up.json";
import negativeScenario from "../scenarios/funding-flips-negative.json";
import spikeScenario from "../scenarios/funding-spikes.json";
import rateShockScenario from "../scenarios/rate-shock.json";

const SCENARIO_ROWS = [
  { key: "flat", label: "Flat (at entry implied APR)", scenario: flatScenario, pending: false },
  {
    key: "dries-up",
    label: "Funding dries up (0%)",
    scenario: driesUpScenario,
    pending: false,
  },
  {
    key: "negative",
    label: "Funding flips negative (-5%)",
    scenario: negativeScenario,
    pending: false,
  },
  {
    key: "spike",
    label: "Funding spikes (30%)",
    scenario: spikeScenario,
    pending: false,
  },
  {
    key: "shock-10pt",
    label: "Rate shock (10 percentage point upward move)",
    scenario: rateShockScenario,
    pending: false,
  },
  {
    key: "historical",
    label: "Historical replay (60-day window)",
    scenario: null,
    pending: true,
  },
  {
    key: "shock-max-1d",
    label: "Rate shock (max 1-day move)",
    scenario: null,
    pending: true,
  },
];

function computeRow(row, baseInputs, buildResults) {
  if (row.pending) {
    return {
      key: row.key,
      label: row.label,
      pending: true,
      effectiveFixedRate: null,
      netLockedIn: null,
      totalSettlement: null,
      unrealisedPnl: null,
      maintenanceMargin: null,
      liquidationRate: null,
    };
  }

  const scenarioInputs = row.scenario?.inputs ?? {};
  const mergedInputs = {
    ...baseInputs,
    ...scenarioInputs,
    TRem: scenarioInputs.TRem ?? baseInputs.TRem ?? scenarioInputs.T ?? baseInputs.T,
    rMark: scenarioInputs.rMark ?? baseInputs.rMark,
  };

  const results = typeof buildResults === "function" ? buildResults(mergedInputs) : {};

  return {
    key: row.key,
    label: row.label,
    pending: false,
    effectiveFixedRate: results?.effectiveFixedRate ?? null,
    netLockedIn: results?.netLockedIn ?? null,
    totalSettlement: results?.totalSettlement ?? null,
    unrealisedPnl: results?.unrealisedPnl ?? null,
    maintenanceMargin: results?.maintenanceMargin ?? null,
    liquidationRate: results?.liquidationRate ?? null,
  };
}

export default function ScenarioComparison({ inputs = {}, buildResults }) {
  const unit = inputs.collateralUnit || "ETH";
  const rows = SCENARIO_ROWS.map((row) => computeRow(row, inputs, buildResults));

  return (
    <section className="card" aria-labelledby="scenario-comparison-heading">
      <span className="badge">Illustrative presets</span>
      <h2 id="scenario-comparison-heading">Scenario comparison</h2>
      <p className="lead">
        Compares Alex&apos;s outcomes across example scenarios, including what the Boros position
        paid or received.
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Scenario</th>
              <th scope="col">Effective fixed rate</th>
              <th scope="col">Net locked in</th>
              <th scope="col">Total settlement</th>
              <th scope="col">Unrealised P&amp;L</th>
              <th scope="col">Maintenance margin (MM)</th>
              <th scope="col">Liquidation implied APR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              if (row.pending) {
                return (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    <td>data pending</td>
                    <td>data pending</td>
                    <td>data pending</td>
                    <td>data pending</td>
                    <td>data pending</td>
                    <td>data pending</td>
                  </tr>
                );
              }

              return (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  <td>{formatPercent(row.effectiveFixedRate)}</td>
                  <td>{formatCollateral(row.netLockedIn, unit)}</td>
                  <td>{formatCollateral(row.totalSettlement, unit)}</td>
                  <td>{formatCollateral(row.unrealisedPnl, unit)}</td>
                  <td>{formatCollateral(row.maintenanceMargin, unit)}</td>
                  <td>{formatPercent(row.liquidationRate)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note">
        Funding rows take mark rate (rMark) from the form unless the scenario sets it. All rows use
        remaining days (TRem), daily volatility (sigmaD) and liquidation fee (fL) from the form,
        while days to maturity at entry (T) and floating rate (rFloat) come from the scenario file.
      </p>
    </section>
  );
}
