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
  // Each row stands on its own scenario file. Only the collateral unit and the two inputs the
  // files leave out (daily volatility and the liquidation fee) come from the base inputs, and
  // neither affects these columns. A file without TRem or rMark is at entry.
  const mergedInputs = {
    collateralUnit: baseInputs.collateralUnit,
    sigmaD: baseInputs.sigmaD,
    fL: baseInputs.fL,
    ...scenarioInputs,
    TRem: scenarioInputs.TRem ?? scenarioInputs.T,
    rMark: scenarioInputs.rMark ?? scenarioInputs.rFix,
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

const signClass = (value) =>
  typeof value === "number" && !Number.isNaN(value) && value < 0 ? "num is-negative" : "num";

const COLUMNS = [
  "Effective fixed rate",
  "Net locked in",
  "Boros leg (total settlement)",
  "Unrealised P&L",
  "Maintenance margin",
  "Liquidation at",
];

export default function ScenarioComparison({ inputs = {}, buildResults }) {
  const unit = inputs.collateralUnit || "ETH";
  const rows = SCENARIO_ROWS.map((row) => computeRow(row, inputs, buildResults));

  return (
    <section className="panel" aria-labelledby="scenario-comparison-heading">
      <div className="panel-head">
        <h2 id="scenario-comparison-heading">Spec scenarios</h2>
        <span className="tag">Illustrative</span>
      </div>
      <p className="panel-sub">
        The saved scenarios from the spec, on the made-up 6% and 60-day example. They are fixed
        reference cases and don&apos;t change with your inputs.
      </p>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Scenario</th>
              {COLUMNS.map((name) => (
                <th scope="col" className="num" key={name}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              if (row.pending) {
                return (
                  <tr key={row.key} className="is-pending">
                    <th scope="row">{row.label}</th>
                    <td className="num" colSpan={COLUMNS.length}>
                      Data pending from the backtest
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  <td className="num">{formatPercent(row.effectiveFixedRate)}</td>
                  <td className="num">{formatCollateral(row.netLockedIn, unit)}</td>
                  <td className={signClass(row.totalSettlement)}>
                    {formatCollateral(row.totalSettlement, unit)}
                  </td>
                  <td className={signClass(row.unrealisedPnl)}>
                    {formatCollateral(row.unrealisedPnl, unit)}
                  </td>
                  <td className="num">{formatCollateral(row.maintenanceMargin, unit)}</td>
                  <td className="num">{formatPercent(row.liquidationRate)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="footnote">
        Every input comes from the scenario files in planner/src/scenarios. Rows without a mark rate
        or days left are valued at entry, with 60 days to go, so their liquidation rate is 33.58%.
        The spec&apos;s 34.1% is the same position a day later, with 59 days left, as in the rate
        shock row.
      </p>
    </section>
  );
}
