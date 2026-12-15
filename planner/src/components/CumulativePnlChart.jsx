import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";

const LINE_COLORS = ["#2563eb", "#16a34a", "#d0598f", "#d97706", "#7c3aed", "#0891b2"];

function formatCollateralTick(value, unit) {
  if (typeof value !== "number" || Number.isNaN(value)) return "";
  return `${value.toFixed(5)} ${unit}`;
}

function formatTooltipValue(value, unit) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

/**
 * Renders cumulative P&L lines across scenarios with an optional liquidation level.
 *
 * @param {object} [inputs] - Form inputs, including collateralUnit (defaults to "ETH").
 * @param {Array<Object<string, any>>} [seriesData] - Per-step rows shaped like { label, [scenarioId]: value }.
 * @param {Array<{ id?: string, key?: string, label?: string }>} [scenarios] - Scenario definitions with id, key, or label.
 * @param {number|null} [liquidationPnl] - Optional P&L threshold in collateral units for the reference line.
 */

export default function CumulativePnlChart({
  inputs = {},
  seriesData = [],
  scenarios = [],
  liquidationPnl = null,
}) {
  const unit = inputs?.collateralUnit || "ETH";
  const hasSeries =
    Array.isArray(seriesData) &&
    seriesData.length > 0 &&
    Array.isArray(scenarios) &&
    scenarios.length > 0;

  return (
    <section className="card" aria-labelledby="cumulative-pnl-heading">
      <h2 id="cumulative-pnl-heading">Cumulative P&amp;L by scenario</h2>

      {!hasSeries ? (
        <p role="status" className="lead">
          Cumulative P&amp;L paths are pending scenario series and engine outputs. One line per
          scenario and the liquidation level will appear here once data is connected.
        </p>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seriesData} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 12 }}
                tickFormatter={(val) => formatCollateralTick(val, unit)}
                width={76}
              />
              <Tooltip formatter={(val) => formatTooltipValue(val, unit)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {typeof liquidationPnl === "number" && !Number.isNaN(liquidationPnl) && (
                <ReferenceLine
                  y={liquidationPnl}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{ value: "Liquidation", position: "insideTopRight", fontSize: 11 }}
                />
              )}
              {scenarios.map((scenario, idx) => {
                const key = scenario.id ?? scenario.key ?? `scenario_${idx}`;
                const stroke = LINE_COLORS[idx % LINE_COLORS.length];
                return (
                  <Line
                    key={key}
                    type="stepAfter"
                    dataKey={key}
                    name={scenario.label ?? key}
                    stroke={stroke}
                    strokeWidth={2}
                    dot={false}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
