import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";

// Muted, distinguishable series colours that sit with the page palette.
const LINE_COLORS = ["#0b6b4f", "#2f5d8a", "#b5651d", "#7a4f9e", "#5f6b76", "#9c3d54"];
const AXIS_TICK = {
  fontSize: 11,
  fontFamily: "IBM Plex Mono, ui-monospace, monospace",
  fill: "#5b6470",
};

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
    <section className="panel" aria-labelledby="cumulative-pnl-heading">
      <div className="panel-head">
        <h2 id="cumulative-pnl-heading">Cumulative P&amp;L by scenario</h2>
      </div>

      {!hasSeries ? (
        <div className="empty-chart" role="status">
          <p className="empty-title">Chart not connected yet</p>
          <p>
            One line per scenario, plus the liquidation level, will show here once the engine series
            are wired to the chart.
          </p>
        </div>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seriesData} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
              <CartesianGrid stroke="#e7e9e4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#d5d8d2" }}
              />
              <YAxis
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => formatCollateralTick(val, unit)}
                width={76}
              />
              <Tooltip formatter={(val) => formatTooltipValue(val, unit)} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />
              {typeof liquidationPnl === "number" && !Number.isNaN(liquidationPnl) && (
                <ReferenceLine
                  y={liquidationPnl}
                  stroke="#b42318"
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
