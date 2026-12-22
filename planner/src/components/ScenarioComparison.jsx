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
    TRem: scenarioInputs.TRem ?? baseInputs.TRem,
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
        <h2 id="scenario-comparison-heading">Scenario comparison</h2>
        <span className="tag">Illustrative</span>
      </div>
      <p className="panel-sub">
        Alex&apos;s hedge under different funding paths. The fixed rate stays put because the hedge
        cancels the floating leg. The Boros leg is what changes.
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
        Funding rows take the mark rate from the form unless the scenario sets it. Every row uses
        days left, daily volatility and the liquidation fee from the form. Days to maturity at entry
        and the floating rate come from the scenario file.
      </p>
    </section>
  );
}
